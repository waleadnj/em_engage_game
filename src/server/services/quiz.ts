import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { findQuestion, toFeedback, toStopView, type AttemptResult, type AttemptView, type Feedback } from "@/lib/game";
import { trailContentSchema } from "@/lib/trail-content";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { awardBadges } from "@/server/services/awards";
import { findEligibleMission } from "@/server/services/missions";
import { awardLevels } from "@/server/services/progress";

const isUniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === "P2002";

/** An option order that varies between attempts but stays put when the page reloads. */
function orderKey(attemptId: string, optionId: string) {
  return createHash("sha256").update(attemptId).update(optionId).digest("hex");
}

/** Starts the trail, or resumes the unfinished attempt. */
export async function startAttempt(actor: Actor, slug: string): Promise<string> {
  const mission = await findEligibleMission(db, actor, { slug });
  const open = { userId: actor.id, missionId: mission.id, completedAt: null };
  const existing = await db.quizAttempt.findFirst({ where: open, select: { id: true } });
  if (existing) return existing.id;

  const questionIds = mission.content.stops.map((stop) => stop.questions[randomInt(stop.questions.length)]!.id);
  try {
    return await db.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.create({
        data: { userId: actor.id, missionId: mission.id, versionId: mission.versionId, questionIds },
      });
      const { count } = await tx.missionCompletion.createMany({
        data: [{ userId: actor.id, missionId: mission.id }],
        skipDuplicates: true,
      });
      const related = { type: "Mission" as const, id: mission.id };
      if (count === 1) await recordEvent(tx, actor.id, "mission_started", related);
      await recordEvent(tx, actor.id, "quiz_started", related);
      return attempt.id;
    });
  } catch (error) {
    // Another tab started one at the same moment. Use that.
    if (!isUniqueViolation(error)) throw error;
    return (await db.quizAttempt.findFirstOrThrow({ where: open, select: { id: true } })).id;
  }
}

/** Someone else's attempt looks the same as one that does not exist. */
async function findOwnAttempt(actor: Actor, attemptId: string) {
  requirePermission(actor, "game:play");
  const attempt = await db.quizAttempt.findFirst({
    where: { id: attemptId, userId: actor.id },
    include: { answers: true, version: true, mission: { select: { slug: true } } },
  });
  if (!attempt) throw new AppError("NOT_FOUND", "We couldn't find that game.");
  // The version the game began on, which may be older than the one now published.
  return { ...attempt, content: trailContentSchema.parse(attempt.version.content) };
}

export async function getAttempt(actor: Actor, attemptId: string): Promise<AttemptView> {
  const attempt = await findOwnAttempt(actor, attemptId);
  const { content } = attempt;
  const completion = await db.missionCompletion.findFirst({
    where: { userId: actor.id, missionId: attempt.missionId, status: "COMPLETED" },
  });
  return {
    id: attempt.id,
    mission: { slug: attempt.mission.slug, title: content.title, answerPoints: content.answerPoints },
    replay: completion !== null,
    finished: attempt.completedAt !== null,
    stops: attempt.questionIds.map((id) => {
      const found = findQuestion(content, id);
      const answer = attempt.answers.find((a) => a.questionId === id);
      const options = found.question.options.toSorted((a, b) =>
        orderKey(attempt.id, a.id).localeCompare(orderKey(attempt.id, b.id)),
      );
      return toStopView(found, options, answer ? toFeedback(found.question, answer.optionId) : null);
    }),
  };
}

/** Locks one answer. Sending it again, or sending a different one, returns the first answer's feedback. */
export async function submitAnswer(
  actor: Actor,
  input: { attemptId: string; questionId: string; optionId: string },
): Promise<Feedback> {
  const attempt = await findOwnAttempt(actor, input.attemptId);
  if (!attempt.questionIds.includes(input.questionId)) {
    throw new AppError("INVALID", "That question isn't part of this game.");
  }
  const { question } = findQuestion(attempt.content, input.questionId);
  if (!question.options.some((option) => option.id === input.optionId)) {
    throw new AppError("INVALID", "That isn't one of the choices.");
  }
  await db.quizAnswer.createMany({
    data: [{ ...input, isCorrect: toFeedback(question, input.optionId).isCorrect }],
    skipDuplicates: true,
  });
  const locked = await db.quizAnswer.findUniqueOrThrow({
    where: { attemptId_questionId: { attemptId: input.attemptId, questionId: input.questionId } },
  });
  return toFeedback(question, locked.optionId);
}

/**
 * Scores the attempt and awards everything it earned, in one transaction.
 *
 * Each conditional update below lets exactly one request through. A replayed or simultaneous
 * request waits for the first to commit, matches no rows, and awards nothing.
 */
export async function finishAttempt(actor: Actor, attemptId: string): Promise<AttemptResult> {
  const { content, missionId, questionIds } = await findOwnAttempt(actor, attemptId);
  const total = questionIds.length;
  const related = { type: "Mission" as const, id: missionId };

  return db.$transaction(async (tx) => {
    const answers = await tx.quizAnswer.findMany({ where: { attemptId }, select: { isCorrect: true } });
    if (answers.length < total) throw new AppError("INVALID", "Answer every question to finish.");
    const score = answers.filter((answer) => answer.isCorrect).length;
    const { _max } = await tx.quizAttempt.aggregate({
      where: { userId: actor.id, missionId, id: { not: attemptId }, completedAt: { not: null } },
      _max: { score: true },
    });
    const nothingNew: AttemptResult = {
      score,
      total,
      points: { finish: 0, answers: 0 },
      previousBest: _max.score,
      newLevel: null,
      newBadges: [],
    };

    const finished = await tx.quizAttempt.updateMany({
      where: { id: attemptId, completedAt: null },
      data: { completedAt: new Date(), score },
    });
    if (finished.count === 0) return nothingNew;
    await recordEvent(tx, actor.id, "quiz_completed", related);

    // The trail may have closed since the attempt began.
    await findEligibleMission(tx, actor, { id: missionId });

    const completed = await tx.missionCompletion.updateMany({
      where: { userId: actor.id, missionId, periodKey: "once", sequence: 1, status: "IN_PROGRESS" },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    const points = { finish: 0, answers: 0 };
    if (completed.count === 1) {
      points.finish = content.finishPoints;
      await tx.pointTransaction.create({
        data: {
          userId: actor.id,
          kind: "TRAIL_FINISHED",
          amount: points.finish,
          reason: `Finished trail: ${content.title}`,
          missionId,
          idempotencyKey: `mission:${missionId}:${actor.id}:once:1`,
        },
      });
      await recordEvent(tx, actor.id, "mission_completed", related);
    }

    // Only one run per trail can be open at a time, so nothing else can be adding to this sum.
    const { _sum } = await tx.pointTransaction.aggregate({
      where: { userId: actor.id, missionId, kind: "CORRECT_ANSWERS" },
      _sum: { amount: true },
    });
    points.answers = Math.max(0, score * content.answerPoints - (_sum.amount ?? 0));
    if (points.answers > 0) {
      await tx.pointTransaction.create({
        data: {
          userId: actor.id,
          kind: "CORRECT_ANSWERS",
          amount: points.answers,
          reason: `Correct answers: ${content.title}`,
          missionId,
          idempotencyKey: `answers:${attemptId}`,
        },
      });
    }
    return {
      ...nothingNew,
      points,
      newBadges: await awardBadges(tx, actor.id),
      newLevel: await awardLevels(tx, actor.id),
    };
  });
}

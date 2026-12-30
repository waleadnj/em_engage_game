import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { findEligibleMission } from "@/server/services/missions";
import { awardBadges, awardLevels } from "@/server/services/progress";

export type Feedback = { chosenOptionId: string; correctOptionId: string; isCorrect: boolean; explanation: string };
export type QuestionView = {
  id: string;
  text: string;
  options: { id: string; text: string }[];
  /** Present only once the answer is locked. */
  feedback: Feedback | null;
};
export type AttemptView = {
  id: string;
  mission: { slug: string; title: string; pointValue: number };
  /** True when this mission's points were already awarded. */
  practice: boolean;
  finished: boolean;
  questions: QuestionView[];
};
export type AttemptResult = {
  score: number;
  total: number;
  pointsEarned: number;
  newLevel: string | null;
  newBadges: { name: string; description: string }[];
};

const isUniqueViolation = (error: unknown) => (error as { code?: string } | null)?.code === "P2002";

function sample<T>(items: T[], count: number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}

/** An option order that varies between attempts but stays put when the page reloads. */
function orderKey(attemptId: string, optionId: string) {
  return createHash("sha256").update(attemptId).update(optionId).digest("hex");
}

/** Starts the mission's quiz, or resumes the unfinished attempt. */
export async function startAttempt(actor: Actor, slug: string): Promise<string> {
  const mission = await findEligibleMission(db, actor, { slug });
  const { quiz } = mission;
  if (!quiz) throw new AppError("NOT_FOUND", "This mission isn't available.");

  const open = { userId: actor.id, quizId: quiz.id, completedAt: null };
  const existing = await db.quizAttempt.findFirst({ where: open, select: { id: true } });
  if (existing) return existing.id;

  const pool = await db.quizQuestion.findMany({
    where: { category: { in: quiz.categories }, status: "PUBLISHED" },
    select: { id: true },
  });
  if (pool.length < quiz.questionCount) {
    throw new AppError("UNAVAILABLE", "This mission doesn't have enough questions yet.");
  }
  const questionIds = sample(pool, quiz.questionCount).map((question) => question.id);

  try {
    return await db.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.create({ data: { userId: actor.id, quizId: quiz.id, questionIds } });
      const { count } = await tx.missionCompletion.createMany({
        data: [{ userId: actor.id, missionId: mission.id }],
        skipDuplicates: true,
      });
      if (count === 1) await recordEvent(tx, actor.id, "mission_started", { type: "Mission", id: mission.id });
      await recordEvent(tx, actor.id, "quiz_started", { type: "Quiz", id: quiz.id });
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
    include: { answers: true, quiz: { include: { mission: true } } },
  });
  if (!attempt) throw new AppError("NOT_FOUND", "We couldn't find that game.");
  return attempt;
}

export async function getAttempt(actor: Actor, attemptId: string): Promise<AttemptView> {
  const attempt = await findOwnAttempt(actor, attemptId);
  const { mission } = attempt.quiz;
  const [questions, completion] = await Promise.all([
    db.quizQuestion.findMany({ where: { id: { in: attempt.questionIds } }, include: { options: true } }),
    db.missionCompletion.findFirst({ where: { userId: actor.id, missionId: mission.id, status: "COMPLETED" } }),
  ]);
  const byId = new Map(questions.map((question) => [question.id, question]));

  return {
    id: attempt.id,
    mission: { slug: mission.slug, title: mission.title, pointValue: mission.pointValue },
    practice: completion !== null,
    finished: attempt.completedAt !== null,
    questions: attempt.questionIds.map((id) => {
      const question = byId.get(id)!;
      const answer = attempt.answers.find((a) => a.questionId === id);
      return {
        id,
        text: question.questionText,
        options: question.options
          .map((option) => ({ id: option.id, text: option.optionText }))
          .sort((a, b) => orderKey(attempt.id, a.id).localeCompare(orderKey(attempt.id, b.id))),
        feedback: answer
          ? {
              chosenOptionId: answer.optionId,
              correctOptionId: question.options.find((option) => option.isCorrect)!.id,
              isCorrect: answer.isCorrect,
              explanation: question.explanation,
            }
          : null,
      };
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
  const question = await db.quizQuestion.findUniqueOrThrow({
    where: { id: input.questionId },
    include: { options: true },
  });
  const chosen = question.options.find((option) => option.id === input.optionId);
  if (!chosen) throw new AppError("INVALID", "That isn't one of the choices.");

  await db.quizAnswer.createMany({
    data: [{ ...input, isCorrect: chosen.isCorrect }],
    skipDuplicates: true,
  });
  const locked = await db.quizAnswer.findUniqueOrThrow({
    where: { attemptId_questionId: { attemptId: input.attemptId, questionId: input.questionId } },
  });
  return {
    chosenOptionId: locked.optionId,
    correctOptionId: question.options.find((option) => option.isCorrect)!.id,
    isCorrect: locked.isCorrect,
    explanation: question.explanation,
  };
}

/**
 * Scores the attempt and awards everything it earned, in one transaction.
 *
 * Each conditional update below lets exactly one request through. A replayed or simultaneous
 * request waits for the first to commit, matches no rows, and awards nothing.
 */
export async function finishAttempt(actor: Actor, attemptId: string): Promise<AttemptResult> {
  const { quiz, questionIds } = await findOwnAttempt(actor, attemptId);
  const { mission } = quiz;
  const total = questionIds.length;

  return db.$transaction(async (tx) => {
    const answers = await tx.quizAnswer.findMany({ where: { attemptId }, select: { isCorrect: true } });
    if (answers.length < total) throw new AppError("INVALID", "Answer every question to finish.");
    const score = answers.filter((answer) => answer.isCorrect).length;
    const nothingNew: AttemptResult = { score, total, pointsEarned: 0, newLevel: null, newBadges: [] };

    const finished = await tx.quizAttempt.updateMany({
      where: { id: attemptId, completedAt: null },
      data: { completedAt: new Date(), score },
    });
    if (finished.count === 0) return nothingNew;
    await recordEvent(tx, actor.id, "quiz_completed", { type: "Quiz", id: quiz.id });

    // The mission may have closed since the attempt began.
    await findEligibleMission(tx, actor, { id: mission.id });

    const completed = await tx.missionCompletion.updateMany({
      where: { userId: actor.id, missionId: mission.id, periodKey: "once", sequence: 1, status: "IN_PROGRESS" },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    let pointsEarned = 0;
    if (completed.count === 1) {
      pointsEarned = mission.pointValue;
      await tx.pointTransaction.create({
        data: {
          userId: actor.id,
          amount: pointsEarned,
          reason: `Completed mission: ${mission.title}`,
          missionId: mission.id,
          idempotencyKey: `mission:${mission.id}:${actor.id}:once:1`,
        },
      });
      await recordEvent(tx, actor.id, "mission_completed", { type: "Mission", id: mission.id });
    }
    return {
      ...nothingNew,
      pointsEarned,
      newBadges: await awardBadges(tx, actor.id),
      newLevel: await awardLevels(tx, actor.id),
    };
  });
}

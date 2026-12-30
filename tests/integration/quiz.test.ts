import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/server/permissions";
import { listMissions } from "@/server/services/missions";
import { getProgress } from "@/server/services/progress";
import { finishAttempt, getAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";
import { createActor, optionFor, PARENT_MISSION, patchPublished, resetDatabase, stageId, STUDENT_MISSION } from "./helpers";

beforeEach(resetDatabase);

async function answerAll(actor: Actor, attemptId: string, correctCount = 5) {
  const { stops } = await getAttempt(actor, attemptId);
  for (const [index, { question }] of stops.entries()) {
    await submitAnswer(actor, {
      attemptId,
      questionId: question.id,
      optionId: await optionFor(question.id, index < correctCount),
    });
  }
}

async function play(actor: Actor, correctCount = 5) {
  const attemptId = await startAttempt(actor, STUDENT_MISSION);
  await answerAll(actor, attemptId, correctCount);
  return finishAttempt(actor, attemptId);
}

describe("points", () => {
  it("awards the mission's points, a level and badges", async () => {
    const student = await createActor();
    expect(await play(student)).toEqual({
      score: 5,
      total: 5,
      pointsEarned: 100,
      newLevel: "Explorer",
      newBadges: expect.arrayContaining([
        expect.objectContaining({ name: "First Steps" }),
        expect.objectContaining({ name: "Trivia Champion" }),
      ]),
    });
    const progress = await getProgress(student);
    expect(progress).toMatchObject({ points: 100, level: { number: 2, name: "Explorer" }, next: { pointsToGo: 300 } });
  });

  it("awards once when ten finish requests arrive together", async () => {
    const student = await createActor();
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    await answerAll(student, attemptId);
    const results = await Promise.all(Array.from({ length: 10 }, () => finishAttempt(student, attemptId)));

    expect(results.filter((result) => result.pointsEarned > 0)).toHaveLength(1);
    expect(results.every((result) => result.score === 5)).toBe(true);
    expect(await db.pointTransaction.count({ where: { userId: student.id } })).toBe(1);
    expect(await db.userBadge.count({ where: { userId: student.id } })).toBe(2);
    expect(await db.engagementEvent.count({ where: { userId: student.id, eventName: "mission_completed" } })).toBe(1);
  });

  it("gives no points for a practice run, which can still earn a badge", async () => {
    const student = await createActor();
    const first = await play(student, 2);
    expect(first.newBadges.map((badge) => badge.name)).toEqual(["First Steps"]);

    const second = await play(student, 5);
    expect(second).toMatchObject({ pointsEarned: 0, newLevel: null });
    expect(second.newBadges.map((badge) => badge.name)).toEqual(["Trivia Champion"]);
    expect((await getProgress(student)).points).toBe(100);
  });

  it("does not finish until every question is answered", async () => {
    const student = await createActor();
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    await expect(finishAttempt(student, attemptId)).rejects.toMatchObject({ code: "INVALID" });
  });

  it("does not award a mission that closed during play", async () => {
    const student = await createActor();
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    await answerAll(student, attemptId);
    await db.mission.update({ where: { slug: STUDENT_MISSION }, data: { endAt: new Date(Date.now() - 1000) } });
    await expect(finishAttempt(student, attemptId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.pointTransaction.count()).toBe(0);
  });

  it("keeps a level after its threshold rises", async () => {
    const student = await createActor();
    await play(student);
    await db.level.update({ where: { name: "Explorer" }, data: { minimumPoints: 250 } });
    expect((await getProgress(student)).level.name).toBe("Explorer");
  });

  it("cannot be edited or deleted, even directly in the database", async () => {
    await play(await createActor());
    await expect(db.pointTransaction.updateMany({ data: { amount: 9999 } })).rejects.toThrow(/append-only/);
    await expect(db.pointTransaction.deleteMany()).rejects.toThrow(/append-only/);
  });
});

describe("answers", () => {
  it("does not reveal the correct option before an answer is locked", async () => {
    const student = await createActor();
    const attempt = await getAttempt(student, await startAttempt(student, STUDENT_MISSION));
    expect(attempt.stops).toHaveLength(5);
    for (const { question, feedback } of attempt.stops) {
      expect(feedback).toBeNull();
      expect(Object.keys(question).sort()).toEqual(["id", "options", "text"]);
      for (const option of question.options) expect(Object.keys(option).sort()).toEqual(["id", "text"]);
    }
    expect(JSON.stringify(attempt)).not.toMatch(/correct|explanation/i);
  });

  it("keeps the first answer when a different one is sent later", async () => {
    const student = await createActor();
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    const questionId = (await getAttempt(student, attemptId)).stops[0]!.question.id;
    const wrong = await optionFor(questionId, false);
    await submitAnswer(student, { attemptId, questionId, optionId: wrong });
    const retry = await submitAnswer(student, { attemptId, questionId, optionId: await optionFor(questionId, true) });
    expect(retry).toMatchObject({ isCorrect: false, chosenOptionId: wrong });
  });

  it("rejects an option from another question", async () => {
    const student = await createActor();
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    const [a, b] = (await getAttempt(student, attemptId)).stops.map((stop) => stop.question);
    await expect(
      submitAnswer(student, { attemptId, questionId: a!.id, optionId: b!.options[0]!.id }),
    ).rejects.toMatchObject({ code: "INVALID" });
  });

  it("resumes an unfinished game, even when two tabs start together", async () => {
    const student = await createActor();
    const ids = await Promise.all(Array.from({ length: 5 }, () => startAttempt(student, STUDENT_MISSION)));
    expect(new Set(ids).size).toBe(1);
  });
});

describe("access", () => {
  it("hides another student's game", async () => {
    const attemptId = await startAttempt(await createActor(), STUDENT_MISSION);
    const other = await createActor();
    await expect(getAttempt(other, attemptId)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(finishAttempt(other, attemptId)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("keeps student and parent missions apart", async () => {
    const parent = await createActor("PARENT");
    const student = await createActor();
    await expect(startAttempt(parent, STUDENT_MISSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(startAttempt(student, PARENT_MISSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await listMissions(parent)).map((mission) => mission.slug)).toEqual([PARENT_MISSION]);
  });

  it.each([
    ["a draft", { status: "DRAFT" as const }],
    ["not open yet", { startAt: new Date(Date.now() + 60_000) }],
  ])("does not start a mission that is %s", async (_label, data) => {
    await db.mission.update({ where: { slug: STUDENT_MISSION }, data });
    const student = await createActor();
    await expect(startAttempt(student, STUDENT_MISSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await listMissions(student)).toEqual([]);
  });

  it("shows a trail only to students in its stages", async () => {
    const student = await createActor();
    await patchPublished(STUDENT_MISSION, { stageIds: [await stageId("Belong")] });
    expect(await listMissions(student)).toEqual([]);
    await expect(startAttempt(student, STUDENT_MISSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db.studentProfile.update({ where: { userId: student.id }, data: { stageId: await stageId("Belong") } });
    expect(await listMissions(student)).toHaveLength(1);
  });

  it("does not let staff play", async () => {
    const admin = await createActor("SYSTEM_ADMIN");
    await expect(startAttempt(admin, STUDENT_MISSION)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

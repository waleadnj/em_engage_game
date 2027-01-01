import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import type { Actor } from "@/server/permissions";
import { getLeaderboard } from "@/server/services/leaderboard";
import { findPerson, listLeadersForReview, removePerson, resetPlayerName } from "@/server/services/people";
import { getHistory, getProfile, saveProfile } from "@/server/services/profile";
import { finishAttempt, getAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";
import { getOverview } from "@/server/services/reports";
import { getSettings, setAccessibilityEmail, setContactEmail } from "@/server/services/settings";
import { createActor, optionFor, resetDatabase, STUDENT_MISSION } from "./helpers";

beforeEach(resetDatabase);

const settings = { name: "Sky", graduationYear: 2027, interests: ["arts"], leaderboardOptIn: true };

async function play(actor: Actor, correct = 5) {
  const attemptId = await startAttempt(actor, STUDENT_MISSION);
  for (const [index, { question }] of (await getAttempt(actor, attemptId)).stops.entries()) {
    await submitAnswer(actor, { attemptId, questionId: question.id, optionId: await optionFor(question.id, index < correct) });
  }
  await finishAttempt(actor, attemptId);
}

function post(path: string, body: object, cookie = "") {
  return auth().handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", cookie },
      body: JSON.stringify(body),
    }),
  );
}

describe("settings and history", () => {
  it("saves a student's own details", async () => {
    const student = await createActor();
    await saveProfile(student, settings);
    expect(await getProfile(student)).toMatchObject(settings);
    await saveProfile(student, { ...settings, graduationYear: undefined, interests: [] });
    expect(await getProfile(student)).toMatchObject({ graduationYear: null, interests: [] });
    expect(await db.engagementEvent.count({ where: { eventName: "leaderboard_opt_in_changed" } })).toBe(1);
  });

  it("lists finished trails with the best score, for that player only", async () => {
    const student = await createActor();
    await play(student, 2);
    await play(student, 4);
    await play(student, 3);
    expect(await getHistory(student)).toMatchObject([{ points: 130, runs: 3, best: { score: 4, total: 5 } }]);
    expect(await getHistory(await createActor())).toEqual([]);
  });
});

describe("leaderboard", () => {
  it("shows only students who opted in, without IDs", async () => {
    const [shown, hidden] = [await createActor(), await createActor()];
    await saveProfile(shown, settings);
    await play(shown);
    await play(hidden);
    const board = await getLeaderboard(hidden);
    expect(board).toEqual({ optedIn: false, leaders: [{ place: 1, name: "Sky", points: 150, isYou: false }] });
    expect(JSON.stringify(board)).not.toContain(shown.id);
    expect((await getLeaderboard(shown)).leaders[0]!.isYou).toBe(true);

    await saveProfile(shown, { ...settings, leaderboardOptIn: false });
    expect((await getLeaderboard(hidden)).leaders).toEqual([]);
  });

  it("shares places on a tie and ignores earlier weeks and suspended accounts", async () => {
    const [a, b, old, suspended] = await Promise.all([1, 2, 3, 4].map(() => createActor()));
    for (const student of [a!, b!, old!, suspended!]) await saveProfile(student, settings);
    const points = (student: Actor, amount: number, createdAt = new Date()) =>
      db.pointTransaction.create({ data: { userId: student.id, amount, kind: "ADJUSTMENT", reason: "t", idempotencyKey: crypto.randomUUID(), createdAt } });
    await points(a!, 50);
    await points(b!, 50);
    await points(old!, 500, new Date(Date.now() - 8 * 24 * 60 * 60 * 1000));
    await points(suspended!, 500);
    await db.user.update({ where: { id: suspended!.id }, data: { status: "SUSPENDED" } });
    expect((await getLeaderboard(a!)).leaders.map(({ place, points }) => [place, points])).toEqual([[1, 50], [1, 50]]);
  });

  it("is closed to parents", async () => {
    await expect(getLeaderboard(await createActor("PARENT"))).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets an administrator reset an unsuitable name", async () => {
    const admin = await createActor("SYSTEM_ADMIN");
    const student = await createActor();
    await saveProfile(student, { ...settings, name: "Rude Name" });
    await play(student);
    expect(await listLeadersForReview(admin)).toMatchObject([{ name: "Rude Name" }]);
    await resetPlayerName(admin, student.id);
    expect(await getProfile(student)).toMatchObject({ name: expect.stringMatching(/^Player \d{4}$/), leaderboardOptIn: false });
    expect(await listLeadersForReview(admin)).toEqual([]);
  });
});

describe("removing someone's information", () => {
  it("erases who they are and keeps the totals", async () => {
    const admin = await createActor("SYSTEM_ADMIN");
    const email = "leaving@example.test";
    await post("/sign-up/email", { email, password: "a-long-password", name: "Leaving Soon" });
    await db.user.update({ where: { email }, data: { emailVerified: true, onboardedAt: new Date() } });
    const { id, name, role } = await db.user.findUniqueOrThrow({ where: { email } });
    const stage = await db.stage.findFirstOrThrow({ orderBy: { displayOrder: "asc" } });
    await db.studentProfile.create({ data: { userId: id, academicInterests: ["arts"], stageId: stage.id } });
    await db.consentRecord.create({ data: { userId: id, document: "d", version: "1" } });
    await post("/sign-in/email", { email, password: "a-long-password" });
    await post("/request-password-reset", { email, redirectTo: "/reset-password" });
    expect(await db.session.count({ where: { userId: id } })).toBe(1);
    await play({ id, name, role, onboarded: true });

    await expect(removePerson(admin, id, "someone@example.test")).rejects.toMatchObject({ code: "INVALID" });
    await removePerson(admin, id, " Leaving@Example.test ");

    // Nothing in any table mentions them any more.
    const tables = await db.$queryRaw<{ name: string }[]>`
      SELECT quote_ident(tablename) AS name FROM pg_tables WHERE schemaname = 'public'`;
    for (const table of tables) {
      const [row] = await db.$queryRawUnsafe<{ found: number }[]>(
        `SELECT count(*)::int AS found FROM ${table.name} t WHERE t::text ILIKE '%leaving%'`,
      );
      expect(row!.found, table.name).toBe(0);
    }
    for (const count of [
      db.session.count({ where: { userId: id } }),
      db.account.count({ where: { userId: id } }),
      db.studentProfile.count({ where: { userId: id } }),
      db.consentRecord.count({ where: { userId: id } }),
      db.quizAnswer.count({ where: { attempt: { userId: id } } }),
      db.verification.count({ where: { value: id } }),
    ]) {
      expect(await count).toBe(0);
    }
    expect(await db.pointTransaction.count({ where: { userId: id } })).toBe(2);
    expect((await getOverview(admin)).missions[0]).toMatchObject({ completed: 1 });
    expect(await findPerson(admin, email)).toBeNull();
    expect((await post("/sign-in/email", { email, password: "a-long-password" })).status).toBe(401);
    // They can come back as someone new.
    await post("/sign-up/email", { email, password: "a-long-password", name: "Back Again" });
    expect(await db.user.count({ where: { email } })).toBe(1);
  });

  it("is for administrators, and never for staff accounts or themselves", async () => {
    const admin = await createActor("SYSTEM_ADMIN");
    const publisher = await createActor("CONTENT_ADMIN");
    const student = await createActor();
    const emailOf = (actor: Actor) => `${actor.id}@example.test`;
    await expect(removePerson(publisher, student.id, emailOf(student))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(resetPlayerName(publisher, student.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(removePerson(admin, publisher.id, emailOf(publisher))).rejects.toMatchObject({ code: "INVALID" });
    await expect(removePerson(admin, admin.id, emailOf(admin))).rejects.toMatchObject({ code: "INVALID" });
  });
});

describe("passwords and names", () => {
  it("cannot change a name around our checks", async () => {
    expect((await post("/update-user", { name: "<script>" })).status).toBe(404);
  });

  it("gives the same answer whether or not an account exists", async () => {
    await post("/sign-up/email", { email: "real@example.test", password: "a-long-password", name: "Real Person" });
    const [real, fake] = [
      await post("/request-password-reset", { email: "real@example.test" }),
      await post("/request-password-reset", { email: "fake@example.test" }),
    ];
    expect([real.status, await real.text()]).toEqual([fake.status, await fake.text()]);
    expect(await db.devEmail.count({ where: { subject: { startsWith: "Reset" } } })).toBe(1);
  });
});

it("a publisher sets or clears the privacy contact", async () => {
  const publisher = await createActor("CONTENT_ADMIN");
  await setContactEmail(publisher, "privacy@example.test");
  expect((await getSettings()).contactEmail).toBe("privacy@example.test");
  await setAccessibilityEmail(publisher, "access@example.test");
  expect(await getSettings()).toMatchObject({ contactEmail: "privacy@example.test", accessibilityEmail: "access@example.test" });
  await setContactEmail(publisher, "");
  expect((await getSettings()).contactEmail).toBeNull();
  await expect(setAccessibilityEmail(await createActor("CONTENT_AUTHOR"), "x@example.test")).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(setContactEmail(await createActor("CONTENT_AUTHOR"), "x@example.test")).rejects.toMatchObject({ code: "FORBIDDEN" });
});

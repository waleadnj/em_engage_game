import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import { enforceRateLimit } from "@/server/rate-limit";
import { completeOnboarding } from "@/server/services/onboarding";
import { getOverview } from "@/server/services/reports";
import { createActor, resetDatabase } from "./helpers";

beforeEach(resetDatabase);

const person = { email: "new@example.test", password: "a-long-password", name: "New Person" };

function post(path: string, body: object) {
  return auth().handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );
}
const signUp = (extra: object = {}) => post("/sign-up/email", { ...person, ...extra });
const signIn = () => post("/sign-in/email", { email: person.email, password: person.password });

describe("registration", () => {
  it("ignores a role or status sent by the browser", async () => {
    await signUp({ role: "SYSTEM_ADMIN", status: "SUSPENDED", accountType: "SYSTEM_ADMIN" });
    const user = await db.user.findUnique({ where: { email: person.email } });
    // Better Auth may reject the request outright. Either way, no privileged account exists.
    if (user) expect(user).toMatchObject({ role: "STUDENT", status: "ACTIVE" });
    expect(await db.user.count({ where: { role: "SYSTEM_ADMIN" } })).toBe(0);
  });

  it("creates a parent account when asked", async () => {
    expect((await signUp({ accountType: "parent" })).status).toBe(200);
    expect((await db.user.findUniqueOrThrow({ where: { email: person.email } })).role).toBe("PARENT");
  });

  it("rejects an unsuitable display name", async () => {
    expect((await signUp({ name: "<script>" })).status).toBe(400);
  });

  it("does not reveal that an email is already registered", async () => {
    const first = await signUp();
    const second = await signUp();
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await db.user.count({ where: { email: person.email } })).toBe(1);
  });
});

describe("sign-in", () => {
  it("requires a confirmed email", async () => {
    await signUp();
    expect((await signIn()).status).toBe(403);
    await db.user.update({ where: { email: person.email }, data: { emailVerified: true } });
    expect((await signIn()).status).toBe(200);
  });

  it("refuses a suspended account", async () => {
    await signUp();
    await db.user.update({ where: { email: person.email }, data: { emailVerified: true, status: "SUSPENDED" } });
    expect((await signIn()).status).toBe(403);
    expect(await db.session.count()).toBe(0);
  });

  it("limits repeated attempts", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 42; i++) statuses.push((await signIn()).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("permissions", () => {
  it("records onboarding and consent once", async () => {
    const student = await createActor();
    await db.studentProfile.deleteMany();
    await db.user.update({ where: { id: student.id }, data: { onboardedAt: null } });
    await Promise.all([1, 2, 3].map(() => completeOnboarding(student, { interests: ["arts"], leaderboardOptIn: false })));
    expect(await db.consentRecord.count({ where: { userId: student.id } })).toBe(1);
  });

  it.each(["STUDENT", "PARENT", "COUNSELOR", "CONTENT_AUTHOR"] as const)("refuses aggregate reports to %s", async (role) => {
    await expect(getOverview(await createActor(role))).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("counts participants and not staff", async () => {
    await createActor("STUDENT");
    await createActor("PARENT");
    expect(await getOverview(await createActor("SYSTEM_ADMIN"))).toMatchObject({ registered: 2, active30: 0 });
  });
});

it("limits simultaneous game requests", async () => {
  const student = await createActor();
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => enforceRateLimit(student.id, "test", 5, 60)),
  );
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(5);
});

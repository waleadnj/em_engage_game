import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import { closeSampleAccounts, openSampleAccounts, PUBLIC_PASSWORD, sampleAccounts } from "../../prisma/sample-accounts";
import { playTrail, resetDatabase } from "./helpers";

beforeEach(resetDatabase);

const signIn = async (email: string, password: string) =>
  (
    await auth().handler(
      new Request("http://localhost:3000/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password }),
      }),
    )
  ).status;

it("opens every kind of account with a private password, and never the public one", async () => {
  await expect(openSampleAccounts(PUBLIC_PASSWORD)).rejects.toThrow(/public/);
  await expect(openSampleAccounts("short")).rejects.toThrow(/10 to 128/);
  expect(await db.user.count()).toBe(0);
  await openSampleAccounts("executive-preview");
  for (const { email, role } of sampleAccounts) {
    expect(await signIn(email, "executive-preview")).toBe(200);
    expect(await signIn(email, PUBLIC_PASSWORD)).toBe(401);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).role).toBe(role);
  }
});

it("undoes what visitors changed, keeps progress, and can close them all", async () => {
  await openSampleAccounts("executive-preview");
  const { email } = sampleAccounts[0];
  const student = await db.user.update({ where: { email }, data: { onboardedAt: new Date() } });
  const stage = await db.stage.findFirstOrThrow({ orderBy: { displayOrder: "asc" } });
  await db.studentProfile.create({ data: { userId: student.id, stageId: stage.id } });
  await playTrail({ id: student.id, name: student.name, role: "STUDENT", onboarded: true });
  await db.user.update({ where: { email }, data: { name: "Changed", role: "PARENT" } });
  await openSampleAccounts("another-password");
  expect(await signIn(email, "executive-preview")).toBe(401);
  expect(await signIn(email, "another-password")).toBe(200);
  expect(await db.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ name: "Sample Student", role: "STUDENT" });
  expect(await db.missionCompletion.count({ where: { userId: student.id } })).toBe(1);

  await closeSampleAccounts();
  expect(await db.session.count()).toBe(0);
  for (const account of sampleAccounts) expect(await signIn(account.email, "another-password")).toBe(403);
});

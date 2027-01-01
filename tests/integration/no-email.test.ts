import { beforeEach, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { createActor, resetDatabase } from "./helpers";

// Set before anything reads the configuration, which is kept once read.
vi.hoisted(() => (process.env.EMAIL_ADAPTER = "off"));
const { auth } = await import("@/server/auth");
const { changeRole, createResetLink, findPerson } = await import("@/server/services/people");

beforeEach(resetDatabase);

const person = { email: "new@example.test", password: "a-long-password", name: "New Person" };
const post = (path: string, body: object) =>
  auth().handler(
    new Request(`http://localhost:3000/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );
const signIn = (password: string) => post("/sign-in/email", { email: person.email, password });

it("lets people in without confirming an email, and keeps each email to one account", async () => {
  const response = await post("/sign-up/email", person);
  expect(response.status).toBe(200);
  expect((await response.json()).token).toBeTruthy();
  expect((await signIn(person.password)).status).toBe(200);
  expect((await post("/sign-up/email", person)).status).toBe(422);
  expect(await db.user.count({ where: { email: person.email } })).toBe(1);
  expect(await db.devEmail.count()).toBe(0);
  expect((await post("/request-password-reset", { email: person.email })).status).toBe(400);
});

it("gives administrators a reset link that works once, and replaces the last one", async () => {
  const admin = await createActor("SYSTEM_ADMIN");
  await post("/sign-up/email", person);
  const user = (await findPerson(admin, person.email))!;
  const tokenOf = (link: string) => new URL(link).searchParams.get("token")!;
  const reset = async (token: string, newPassword: string) => (await post("/reset-password", { token, newPassword })).status;
  const old = tokenOf(await createResetLink(admin, user.id));
  const link = await createResetLink(admin, user.id);
  expect(link).toMatch(/^http:\/\/localhost:3000\/reset-password\?token=/);
  expect(await reset(old, "first-new-password")).toBe(400);
  expect(await reset(tokenOf(link), "second-new-password")).toBe(200);
  expect(await reset(tokenOf(link), "third-new-password")).toBe(400);
  expect((await signIn(person.password)).status).toBe(401);
  expect((await signIn("second-new-password")).status).toBe(200);
  // Everyone else was signed out, and the log holds no link.
  expect(await db.session.count({ where: { userId: user.id } })).toBe(1);
  const logged = await db.auditLog.findMany({ where: { action: "reset_link_created" } });
  expect(logged).toHaveLength(2);
  expect(JSON.stringify(logged)).not.toContain(tokenOf(link));

  const late = tokenOf(await createResetLink(admin, user.id));
  await db.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  expect(await reset(late, "fourth-new-password")).toBe(400);
});

it("lets administrators alone make links, and give roles to unconfirmed accounts", async () => {
  await post("/sign-up/email", person);
  const admin = await createActor("SYSTEM_ADMIN");
  const user = (await findPerson(admin, person.email))!;
  for (const role of ["STUDENT", "CONTENT_ADMIN"] as const) {
    await expect(createResetLink(await createActor(role), user.id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  await expect(createResetLink(admin, "nobody")).rejects.toMatchObject({ code: "NOT_FOUND" });
  await changeRole(admin, user.id, "CONTENT_AUTHOR");
  expect((await findPerson(admin, person.email))!.role).toBe("CONTENT_AUTHOR");
});

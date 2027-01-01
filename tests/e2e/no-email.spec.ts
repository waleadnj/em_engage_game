import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expectAccessible, signIn, test } from "./helpers";

test("without email, people start at once and an administrator helps with a forgotten password", async ({ page, browser, baseURL }) => {
  const email = `${randomUUID()}@example.test`;
  await page.goto("/sign-up");
  await expect(page.getByText("We don't send email")).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Display name").fill("Trail Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("quest-local-only");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Trail Tester" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByText("Ask an administrator for a reset link")).toBeVisible();
  await expectAccessible(page);

  const context = await browser.newContext({ baseURL: baseURL!, extraHTTPHeaders: { "x-test-ip": "10.77.0.1" } });
  const admin = await context.newPage();
  await signIn(admin, "admin@example.test");
  await admin.getByRole("link", { name: "People" }).click();
  await admin.getByLabel("Email").fill(email);
  await admin.getByRole("button", { name: "Find" }).click();
  await admin.getByRole("button", { name: "Make a reset link" }).click();
  const link = admin.getByLabel("Copy this link and send it to them");
  await expect(link).toHaveValue(/reset-password\?token=/);
  await expectAccessible(admin);

  await page.goto(await link.inputValue());
  await page.getByLabel("New password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Trail Tester" })).toBeVisible();
  await context.close();
});

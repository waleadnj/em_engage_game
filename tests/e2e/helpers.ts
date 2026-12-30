import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";

export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-test-ip": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
  },
});

const PASSWORD = "quest-local-only";

export async function expectAccessible(page: Page) {
  // Entrance animations change opacity, which would skew contrast results.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function register(page: Page, accountType: "Student" | "Parent or guardian") {
  const email = `${randomUUID()}@example.test`;
  await page.goto("/sign-up");
  await expectAccessible(page);
  await page.getByLabel(accountType, { exact: true }).check();
  await page.getByLabel("Display name").fill("Trail Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("link", { name: "Open the test outbox" }).click();
  await page.getByRole("link", { name: `Confirm ${email}` }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Trail Tester" })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel(/I've read the privacy notice/).check();
  await page.getByRole("button", { name: "Start exploring" }).click();
  await expect(page.getByRole("heading", { name: "Level 1: Newcomer" })).toBeVisible();
  await expectAccessible(page);
  return email;
}

export async function signIn(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

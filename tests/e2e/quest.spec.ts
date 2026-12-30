import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { questions } from "../../prisma/sample-content";

const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-test-ip": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
  },
});

const PASSWORD = "quest-local-only";
const all = Object.values(questions).flat();

async function expectAccessible(page: Page) {
  // Entrance animations change opacity, which would skew contrast results.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function register(page: Page, accountType: "Student" | "Parent or guardian") {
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
}

async function signIn(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function answer(page: Page, correct: boolean, keyboard = false) {
  const text = await page.getByRole("heading", { level: 1 }).innerText();
  const question = all.find((candidate) => candidate.text === text)!;
  const option = page.getByLabel(correct ? question.correct : question.wrong[0], { exact: true });
  if (keyboard) {
    await option.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
  } else {
    await option.check();
    await page.getByRole("button", { name: "Lock in answer" }).click();
  }
  await expect(page.getByRole("heading", { name: correct ? "That's right!" : "Not quite. Now you know." })).toBeFocused();
  await expect(page.getByText(question.explanation)).toBeVisible();
}

test("a student registers, plays, earns points once and replays for practice", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

  await page.goto("/");
  await expectAccessible(page);
  await register(page, "Student");

  await page.getByRole("link", { name: "Start the trail" }).click();
  await expect(page.getByText("5 multiple-choice questions")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 5")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Lock in answer" }).click();
  await expect(page.getByText("Pick an answer first.")).toBeVisible();

  await answer(page, false);
  await expectAccessible(page);
  // A reload keeps the locked answer and resumes at the next question.
  await page.reload();
  await expect(page.getByText("Stop 2 of 5")).toBeVisible();
  for (let stop = 2; stop <= 5; stop++) {
    await answer(page, true, true);
    if (stop === 5) break;
    await page.getByRole("button", { name: "Next stop" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  }
  await expect(page.getByText("4 in a row")).toBeVisible();
  await page.getByRole("button", { name: "See your results" }).click();

  await expect(page.getByRole("heading", { name: "Great run!" })).toBeFocused();
  await expect(page.getByText("+100 points")).toBeVisible();
  await expect(page.getByText("Level up: Explorer")).toBeVisible();
  await expect(page.getByText("New badge: Trivia Champion")).toBeVisible();
  await expectAccessible(page);

  await page.reload();
  await expect(page.getByText("You got 4 of 5 right.")).toBeVisible();
  await expect(page.getByText("+100 points")).toBeHidden();

  await page.getByRole("button", { name: "Play again for practice" }).click();
  await expect(page.getByText("Stop 1 of 5, practice run")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Level 2: Explorer" })).toBeVisible();
  await expect(page.getByText("100 points", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(problems).toEqual([]);
});

test("a parent sees only the family trail", async ({ page }) => {
  await register(page, "Parent or guardian");
  await expect(page.getByRole("heading", { name: "The Family Know-How Trail" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The College Know-How Trail" })).toBeHidden();
  expect((await page.goto("/missions/college-know-how"))?.status()).toBe(404);
});

test("a student cannot open the admin area", async ({ page }) => {
  await register(page, "Student");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("an administrator sees totals and no participant details", async ({ page }) => {
  await signIn(page, "admin@example.test");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("Not connected.")).toBeVisible();
  await expect(page.getByText("@example.test")).toBeHidden();
  await expectAccessible(page);
});

test("pages send a strict security policy", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).not.toMatch(/script-src[^;]*unsafe/);
});

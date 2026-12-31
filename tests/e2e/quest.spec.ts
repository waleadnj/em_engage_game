import { expect, type Page } from "@playwright/test";
import { questions } from "../../prisma/sample-content";
import { expectAccessible, register, signIn, test } from "./helpers";

const all = Object.values(questions).flat();

async function answer(page: Page, correct: boolean, keyboard = false) {
  const toQuestion = page.getByRole("button", { name: "Go to the question" });
  await expect(toQuestion.or(page.getByRole("button", { name: "Lock in answer" }))).toBeVisible();
  if (await toQuestion.isVisible()) await toQuestion.click();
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

test("a student registers, plays, earns points once and replays", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Osprey Quest" })).toBeVisible();
  await page.getByRole("button", { name: "Pause motion" }).click();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();
  await page.getByRole("button", { name: "Play motion" }).click();
  await expectAccessible(page);
  await register(page, "Student");

  await page.getByRole("link", { name: "Start the trail" }).first().click();
  await expect(page.getByRole("row", { name: "Finishing the trail 50 50" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Each correct answer 20 100" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Most you can earn 150" })).toBeVisible();
  await expect(page.getByText("5 stops with a question at each")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 5")).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Go to the question" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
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
    if (stop === 2) {
      // The first flight explains itself, and can be skipped.
      await expect(page.getByRole("heading", { name: "Fly to The quad" })).toBeVisible();
      await expectAccessible(page);
      await page.getByRole("button", { name: "Skip flight" }).click();
    }
    if (stop >= 3) await page.getByRole("button", { name: "Skip flight" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  }
  await expect(page.getByText("4 in a row")).toBeVisible();
  await page.getByRole("button", { name: "See your results" }).click();

  await expect(page.getByRole("heading", { name: "Great run!" })).toBeFocused();
  await expect(page.getByText("+130 points")).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText(["50", "80"]);
  await expect(page.getByText("Correct answers (4 at 20 each)")).toBeVisible();
  await expect(page.getByText("Level up: Explorer")).toBeVisible();
  await expect(page.getByText("New badge: Trivia Champion")).toBeVisible();
  await expectAccessible(page);

  await page.reload();
  await expect(page.getByText("You got 4 of 5 right.")).toBeVisible();
  await expect(page.getByText("+130 points")).toBeHidden();

  await page.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText("Stop 1 of 5: Library, replay")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Level 2: Explorer" })).toBeVisible();
  await expect(page.getByText("130 points", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(problems).toEqual([]);
});

test.describe("moving on", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("each trail leads to the next, and the last one says so", async ({ page }) => {
    test.setTimeout(90_000);
    await register(page, "Student");
    await page.getByRole("link", { name: "Start the trail" }).first().click();
    const titles = ["The College Know-How Trail", "The Getting In Trail", "The Money Matters Trail"];
    for (const [index, title] of titles.entries()) {
      await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
      await page.getByRole("button", { name: "Start the trail" }).click();
      for (let stop = 1; stop <= 5; stop++) {
        await answer(page, true);
        await page.getByRole("button", { name: stop === 5 ? "See your results" : "Next stop" }).click();
      }
      await expect(page.getByText("+150 points")).toBeVisible();
      // A page wider than the screen makes phones misplace taps.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
      const next = titles[index + 1];
      if (next) await page.getByRole("link", { name: `Next trail: ${next}` }).click();
    }
    await expect(page.getByText("You've finished every trail that's open to you.")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Next trail/ })).toBeHidden();
    await expectAccessible(page);
    await page.getByRole("link", { name: "See all trails" }).click();
    await expect(page.getByText("You've finished every trail that's open to you")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Level 3: Campus Insider" })).toBeVisible();
    await page.getByRole("link", { name: "explore campus" }).click();
    await expect(page.getByRole("heading", { name: "Explore the Galloway campus" })).toBeVisible();
  });
});

test("an answer tapped before the page has finished loading still counts", async ({ page }) => {
  await register(page, "Student");
  await page.goto("/missions/getting-in");
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 5")).toBeVisible();
  // Hold the scripts back, as a slow connection would, and answer meanwhile.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await page.locator(".choice").nth(1).click();
  await expect(page.locator(".choice input").nth(1)).toBeChecked();
  await expect(page.getByRole("button", { name: "Lock in answer" })).toBeDisabled();
  release();
  await page.getByRole("button", { name: "Lock in answer" }).click();
  await expect(page.getByText("Pick an answer first.")).toBeHidden();
  await expect(page.getByRole("button", { name: "Next stop" })).toBeVisible();
});

test("a player flies between stops, then turns flights off", async ({ page }) => {
  test.setTimeout(60_000);
  await register(page, "Student");
  await page.getByRole("link", { name: "Start the trail" }).first().click();
  await expect(page.getByLabel("Fly the osprey between stops")).toBeChecked();
  await page.getByRole("button", { name: "Start the trail" }).click();
  await answer(page, true);
  await page.getByRole("button", { name: "Next stop" }).click();
  await page.getByRole("button", { name: "Take off" }).click();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await page.getByRole("button", { name: "Keep flying" }).click();
  await page.keyboard.down("ArrowDown");
  await expect(page.getByText(/You caught \d+ of \d+ fish|No fish this time/)).toBeVisible({ timeout: 25_000 });
  await page.keyboard.up("ArrowDown");
  // The arrow keys steer without scrolling the scene away.
  expect((await page.getByRole("img", { name: /^Trail map/ }).boundingBox())!.y).toBeGreaterThanOrEqual(-1);

  await answer(page, true);
  await page.getByRole("button", { name: "Next stop" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Turn flights off" }).click();
  await answer(page, true);
  await page.getByRole("button", { name: "Next stop" }).click();
  await expect(page.getByText("Stop 4 of 5")).toBeVisible();
  await page.goto("/missions/college-know-how");
  await expect(page.getByLabel("Fly the osprey between stops")).not.toBeChecked();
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

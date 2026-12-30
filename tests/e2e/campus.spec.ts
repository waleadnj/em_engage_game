import { expect, type Page } from "@playwright/test";
import { starterPlaces as places } from "../../src/content/starter-places";
import { expectAccessible, register, test } from "./helpers";

const nameFor = async (page: Page) => {
  const clue = await page.getByRole("heading", { level: 1 }).innerText();
  return places.find((place) => place.clue === clue)!.name;
};

async function findNext(page: Page, count: number) {
  await page.getByRole("button", { name: "Fly me to the nearest one" }).click();
  await expect(page.getByText("New place found!")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  if (count === 1) await expectAccessible(page);
  await page.getByRole("button", { name: "Keep flying" }).click();
  await expect(page.getByText(`Found ${count}/10`)).toBeVisible();
}

test("a player explores campus and finds places again from clues", async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await register(page, "Student");
  let saves = 0;
  page.on("requestfinished", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/campus/galloway")) saves += 1;
  });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Campus" }).click();
  await expect(page.getByRole("heading", { name: "Explore the Galloway campus" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Solve clues" })).toBeHidden();
  await expectAccessible(page);
  for (const count of [1, 2, 3]) await findNext(page, count);

  await page.getByRole("button", { name: "Solve clues" }).click();
  await expect(page.getByText("Find this place")).toBeVisible();
  await expectAccessible(page);
  // Landing in the wrong spot says so.
  await page.getByRole("button", { name: "Land here" }).click();
  await expect(page.getByText(/Not this time|no building on your list/)).toBeVisible();
  await page.getByText("Answer from a list instead").click();
  for (let solved = 1; solved <= 3; solved++) {
    const name = await nameFor(page);
    await page.getByRole("listitem").getByRole("button", { name, exact: true }).click();
    await expect(page.getByText(`Yes! That's ${name}.`)).toBeVisible();
  }
  // The last answer is still on its way to the server, so let it arrive before reloading.
  // Three places found and three clues solved make six saves.
  await expect.poll(() => saves).toBe(6);
  await page.reload();
  await expect(page.getByText("Found 3/10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play the clues again" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("a player steers with the keyboard and lands on a clue's answer", async ({ page }) => {
  test.setTimeout(60_000);
  await register(page, "Student");
  await page.goto("/campus");
  await expect(page.getByRole("heading", { name: "Explore the Galloway campus" })).toBeVisible();
  // The Lodge is up and to the left of the start.
  await page.waitForTimeout(500);
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowLeft");
  await expect(page.getByRole("heading", { name: "The Lodge at Lakeside" })).toBeVisible({ timeout: 10_000 });
  await page.keyboard.up("ArrowUp");
  await page.keyboard.up("ArrowLeft");
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(400);
});

test("a player goes back to a place they already found", async ({ page }) => {
  test.setTimeout(60_000);
  await register(page, "Student");
  await page.goto("/campus");
  await findNext(page, 1);
  const lodge = page.getByRole("heading", { name: "The Lodge at Lakeside", level: 1 });
  const visit = page.getByRole("button", { name: "Visit The Lodge at Lakeside" });

  // Still over it: the button on the map opens it again, and so does Enter.
  await visit.click();
  await expect(lodge).toBeVisible();
  await expect(page.getByText("New place found!")).toBeHidden();
  await page.getByRole("button", { name: "Keep flying" }).click();
  await expect(visit).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(lodge).toBeVisible();
  await page.getByRole("button", { name: "Keep flying" }).click();

  // Away from it the button goes, and tapping its pin flies back.
  await page.keyboard.down("ArrowDown");
  await expect(visit).toBeHidden();
  await page.waitForTimeout(150);
  await page.keyboard.up("ArrowDown");
  await page.waitForTimeout(900);
  await expect(lodge).toBeHidden();
  const map = page.getByRole("application");
  await map.scrollIntoViewIfNeeded();
  const box = (await map.boundingBox())!;
  // The pin is above the osprey, so tap upward until it answers.
  for (let up = 60; up < box.height / 2 && !(await lodge.isVisible()); up += 22) {
    await map.click({ position: { x: box.width / 2, y: box.height / 2 - up } });
    // Another tap would call off a flight already on its way.
    await lodge.waitFor({ timeout: 1800 }).catch(() => {});
  }
  await expect(lodge).toBeVisible();
  await page.getByRole("button", { name: "Keep flying" }).click();

  // And from the list, any time.
  await page.getByRole("listitem").getByRole("button", { name: "The Lodge at Lakeside" }).click();
  await expect(lodge).toBeVisible({ timeout: 8000 });
  await expect(page.getByText("Found 1/10")).toBeVisible();
});

test.describe("with less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("places open straight away", async ({ page }) => {
    await register(page, "Parent or guardian");
    await page.goto("/campus");
    await page.getByRole("button", { name: "Fly me to the nearest one" }).click();
    await expect(page.getByText("New place found!")).toBeVisible({ timeout: 1500 });
  });
});

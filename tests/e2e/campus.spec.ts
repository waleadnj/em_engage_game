import { expect, type Page } from "@playwright/test";
import { campusMaps } from "../../src/content/campus-maps";
import { expectAccessible, register, test } from "./helpers";

const { places } = campusMaps[0]!;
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

test.describe("with less motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("places open straight away", async ({ page }) => {
    await register(page, "Parent or guardian");
    await page.goto("/campus");
    await page.getByRole("button", { name: "Fly me to the nearest one" }).click();
    await expect(page.getByText("New place found!")).toBeVisible({ timeout: 1500 });
  });
});

import { expect } from "@playwright/test";
import { expectAccessible, register, signIn, test } from "./helpers";

test.use({ contextOptions: { reducedMotion: "reduce" } });

// Adds a badge everyone can see, so this runs with the site-wide tests.
test("a publisher adds a badge and a player earns it on the map", async ({ page, browser }) => {
  test.setTimeout(90_000);
  page.on("dialog", (dialog) => dialog.accept());
  const context = await browser.newContext({ extraHTTPHeaders: { "x-test-ip": "10.99.0.1" }, reducedMotion: "reduce" });
  const player = await context.newPage();
  await register(player, "Student");
  const discover = async () => {
    await player.getByRole("button", { name: "Fly me to the nearest one" }).click();
    await expect(player.getByText("New place found!")).toBeVisible();
  };
  await player.goto("/campus");
  await discover();

  await signIn(page, "publisher@example.test");
  await page.getByRole("link", { name: "Badges" }).click();
  await expect(page.getByText(/worth up to [\d,]+ points/)).toBeVisible();
  await expect(page.getByText(/nobody can reach it yet/)).toBeVisible();
  await expectAccessible(page);
  const add = page.getByRole("region", { name: "Add a badge" });
  await add.getByLabel("Name").fill("Two Stops");
  await add.getByLabel("How it's earned").fill("Find two places on campus.");
  await add.getByLabel("Rule").selectOption("Find a number of campus places");
  await add.getByLabel("How many").fill("0");
  await add.getByRole("button", { name: "Add badge" }).click();
  await expect(page.getByText("Use at least 1 for how many.")).toBeVisible();
  await expect(add.getByLabel("Name")).toHaveValue("Two Stops");
  await add.getByLabel("How many").fill("2");
  await add.getByLabel("Picture").selectOption("Map pin");
  await add.getByRole("button", { name: "Add badge" }).click();
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Two Stops" }) });
  // Players from other tests may have found two places already, and get it at once.
  const earnedBy = async () => Number((await card.getByText(/^Earned by \d+/).innerText()).match(/\d+/)![0]);
  const before = await earnedBy();

  await player.getByRole("button", { name: "Back to the map" }).click();
  await discover();
  await expect(player.getByText("New badge: Two Stops")).toBeVisible();
  await expectAccessible(player);
  await player.goto("/dashboard");
  await expect(player.getByRole("heading", { name: "Two Stops Earned" })).toBeVisible();

  await page.reload();
  expect(await earnedBy()).toBe(before + 1);
  await card.getByRole("button", { name: "Retire Two Stops" }).click();
  await expect(page.getByRole("heading", { name: "Two Stops (retired)" })).toBeVisible();
  await player.reload();
  await expect(player.getByRole("heading", { name: "Two Stops Earned" })).toBeVisible();
  await context.close();
});

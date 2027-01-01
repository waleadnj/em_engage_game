import { expect } from "@playwright/test";
import { expectAccessible, register, signIn, test } from "./helpers";

test("a publisher turns flights off for everyone, then on again", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await signIn(page, "publisher@example.test");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByText("Flights are on for everyone.")).toBeVisible();
  await expectAccessible(page);

  const context = await browser.newContext({ extraHTTPHeaders: { "x-test-ip": "10.77.0.1" } });
  const player = await context.newPage();
  await register(player, "Student");
  const playFirstStop = async () => {
    await player.goto("/missions/college-know-how");
    await player.locator("main button.btn").click();
    await player.getByRole("button", { name: /Go to the question|Lock in answer/ }).first().waitFor();
    const toQuestion = player.getByRole("button", { name: "Go to the question" });
    if (await toQuestion.isVisible()) await toQuestion.click();
    await player.locator(".choice").first().click();
    await player.getByRole("button", { name: "Lock in answer" }).click();
    await player.getByRole("button", { name: "Next stop" }).click();
  };

  try {
    await page.getByRole("button", { name: "Turn flights off" }).click();
    await expect(page.getByText("Flights are off for everyone.")).toBeVisible();
    await player.goto("/missions/college-know-how");
    await expect(player.getByRole("heading", { name: "The College Know-How Trail" })).toBeVisible();
    await expect(player.getByLabel("Fly the osprey between stops")).toBeHidden();
    await playFirstStop();
    await expect(player.getByText("Stop 2 of 5")).toBeVisible();
  } finally {
    await page.getByRole("button", { name: "Turn flights on" }).click();
    await expect(page.getByText("Flights are on for everyone.")).toBeVisible();
  }
  await playFirstStop();
  await expect(player.getByRole("button", { name: "Take off" })).toBeVisible();
  await context.close();
});

test("a publisher sets the privacy contact that everyone sees", async ({ page }) => {
  await signIn(page, "publisher@example.test");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Privacy contact email").fill("privacy@example.test");
  await page.getByRole("button", { name: "Save contact", exact: true }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByLabel("Accessibility contact email").fill("access@example.test");
  await page.getByRole("button", { name: "Save accessibility contact" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toHaveCount(2);
  await page.goto("/accessibility");
  await expect(page.getByRole("link", { name: "access@example.test" })).toBeVisible();
  await page.goto("/privacy");
  await expect(page.getByRole("link", { name: "privacy@example.test" })).toBeVisible();
  await expectAccessible(page);
});

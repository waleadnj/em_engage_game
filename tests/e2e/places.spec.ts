import { expect } from "@playwright/test";
import sharp from "sharp";
import { expectAccessible, register, signIn, test } from "./helpers";

// Adds a place that every campus test would otherwise meet, so this file runs with the site-wide tests.
test("a place goes from writer to publisher to the map", async ({ page, browser }) => {
  test.setTimeout(90_000);
  page.on("dialog", (dialog) => dialog.accept());
  await signIn(page, "writer@example.test");
  await page.getByRole("link", { name: "Places" }).click();
  await expect(page.getByRole("link", { name: "Building 71" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "New place" }).click();
  await expect(page.getByRole("heading", { name: "Unnamed place", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Add a name.")).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("The Dock");
  await page.getByLabel("What's there").fill("A quiet place by the water.");
  await page.getByLabel("Fun fact").fill("Ospreys like it too.");
  await page.getByRole("textbox", { name: "Clue" }).fill("Sit at the dock by the lake.");
  // In the lake, right where players start.
  const map = page.getByAltText("Map of the Galloway campus");
  const box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width * (1180 / 1650), y: box.height * (530 / 1275) } });
  await page.getByRole("button", { name: "Up", exact: true }).click();
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#79bde9" } }).jpeg().toBuffer();
  await page.getByLabel("Add a photo").setInputFiles({ name: "dock.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.getByLabel("Describe the photo").fill("A wooden dock on a lake");
  await expect(page.getByAltText("A wooden dock on a lake")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("The clue gives away the name")).toBeVisible();
  await page.getByRole("textbox", { name: "Clue" }).fill("Sit with your feet over the lake.");
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Sent for review.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();

  await signIn(page, "publisher@example.test");
  await page.getByRole("link", { name: "Places" }).click();
  await page.getByRole("link", { name: "The Dock" }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published. Players see it")).toBeVisible();

  const context = await browser.newContext({ extraHTTPHeaders: { "x-test-ip": "10.88.0.1" } });
  const player = await context.newPage();
  try {
    await register(player, "Student");
    await player.goto("/campus");
    await expect(player.getByText("Found 0/11").or(player.getByText("Found 1/11"))).toBeVisible();
    // It is so close to the start that the osprey lands there at once.
    await expect(player.getByRole("heading", { name: "The Dock", level: 2 })).toBeVisible({ timeout: 10_000 });
    const picture = player.getByAltText("A wooden dock on a lake");
    await expect(picture).toBeVisible();
    expect(await picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(900);
    const address = (await picture.getAttribute("src"))!;
    await player.getByRole("button", { name: "Back to the map" }).click();
    await player.getByRole("button", { name: "Sign out" }).click();
    await expect(player.getByRole("link", { name: "Create account" })).toBeVisible();
    expect((await player.request.get(address)).status()).toBe(404);
  } finally {
    await page.getByRole("button", { name: "Hide The Dock" }).click();
    await expect(page.getByRole("button", { name: "Show The Dock" })).toBeVisible();
    await context.close();
  }
});

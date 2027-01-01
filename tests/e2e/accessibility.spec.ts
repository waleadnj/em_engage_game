import { expect, type Locator, type Page } from "@playwright/test";
import { expectAccessible, register, signIn, test } from "./helpers";

/** These cover what automated checkers can't judge: motion, pictures behind text, zoom and outlines. */

const still = async (canvas: Locator) => {
  const before = await canvas.screenshot();
  await canvas.page().waitForTimeout(700);
  return before.equals(await canvas.screenshot());
};

/** Contrast between two computed colors, such as "rgb(0, 42, 92)". */
const contrast = (page: Page, a: string, b: string) =>
  page.evaluate(
    ([first, second]) => {
      const luminance = (color: string) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const [x, y] = [luminance(first!), luminance(second!)].sort((m, n) => n - m);
      return (x! + 0.05) / (y! + 0.05);
    },
    [a, b],
  );
const style = (locator: Locator, name: string) => locator.evaluate((element, property) => getComputedStyle(element).getPropertyValue(property), name);

test("the campus map can be paused, and its words and outlines show over any part of it", async ({ page }) => {
  await register(page, "Student");
  await page.goto("/campus");
  const map = page.getByRole("application");
  await expect(page.getByText("Found 0/10")).toBeVisible();
  await page.waitForTimeout(1200);
  expect(await still(map)).toBe(false);
  await page.getByRole("button", { name: "Pause motion" }).click();
  // Keep the pointer's outline out of the picture.
  await page.mouse.move(0, 0);
  expect(await still(map)).toBe(true);
  // It can still be flown by hand.
  const before = await map.screenshot();
  await map.focus();
  await page.keyboard.press("ArrowRight", { delay: 400 });
  expect(before.equals(await map.screenshot())).toBe(false);
  await page.reload();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();

  const count = page.getByText("Found 0/10");
  const sound = page.getByRole("button", { name: "Sound" });
  for (const words of [count, sound]) {
    expect(await contrast(page, await style(words, "color"), await style(words, "background-color"))).toBeGreaterThan(4.5);
  }
  expect(await contrast(page, await style(count.locator("span"), "color"), await style(count, "background-color"))).toBeGreaterThan(4.5);
  // The keyboard outline is gold beside navy, so one of the two stands out on any background.
  await page.keyboard.press("Tab");
  await sound.focus();
  expect(await style(sound, "outline-style")).toBe("solid");
  expect(await style(sound, "box-shadow")).toContain("7px");
});

test.describe("with a device set to reduce motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the campus map keeps still from the start", async ({ page }) => {
    await register(page, "Student");
    await page.goto("/campus");
    await page.waitForTimeout(1200);
    expect(await still(page.getByRole("application"))).toBe(true);
  });
});

test("nothing is cut off on the smallest screens", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const inside = async (locator: Locator) => {
    const box = (await locator.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  };
  await page.goto("/");
  for (const line of await page.getByRole("heading", { level: 1 }).locator("span").all()) await inside(line);
  await inside(page.getByRole("link", { name: "Press start" }));
  await signIn(page, "admin@example.test");
  const nav = page.getByRole("navigation", { name: "Staff" });
  await expect(nav).toBeVisible();
  for (const link of await nav.getByRole("link").all()) await inside(link);
  // The editors hold the widest forms.
  for (const [list, item] of [
    ["Places", "The Lodge at Lakeside"],
    ["Trails", "The Getting In Trail"],
  ] as const) {
    await nav.getByRole("link", { name: list }).click();
    await page.getByRole("link", { name: item }).first().click();
    await expect(page.getByRole("button", { name: "Save draft" })).toBeVisible();
    for (const field of await page.locator("main :is(input, textarea, select, button, img, h2)").all()) {
      if (await field.isVisible()) await inside(field);
    }
  }
});

test("answers, the menu and page names are clear without relying on color", async ({ page }) => {
  await register(page, "Student");
  expect(await style(page.getByRole("link", { name: "Trails", exact: true }), "text-decoration-line")).toBe("underline");
  expect(await style(page.getByRole("link", { name: "History" }), "text-decoration-line")).toBe("none");
  await page.goto("/missions/getting-in");
  await expect(page).toHaveTitle("The Getting In Trail | Osprey Quest");
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page).toHaveTitle("Playing The Getting In Trail | Osprey Quest");
  const choice = page.locator(".choice").first();
  // Against the lightest blue the panel uses.
  expect(await contrast(page, await style(choice, "border-top-color"), "#0d3a70")).toBeGreaterThan(3);
  const mark = () => choice.evaluate((element) => getComputedStyle(element, "::after").content);
  expect(await choice.evaluate((element) => getComputedStyle(element, "::before").borderTopWidth)).toBe("2px");
  expect(await mark()).toBe("none");
  await choice.click();
  expect(await mark()).not.toBe("none");
});

test("the arrow keys scroll the flying instructions until take-off", async ({ page }) => {
  await register(page, "Student");
  await page.goto("/missions/getting-in");
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 5")).toBeVisible();
  await page.locator(".choice").first().click();
  await page.getByRole("button", { name: "Lock in answer" }).click();
  await page.getByRole("button", { name: "Next stop" }).click();
  const takeOff = page.getByRole("button", { name: "Take off" });
  await expect(takeOff).toBeVisible();
  const arrowIsTaken = () =>
    page.evaluate(() => !window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })));
  expect(await arrowIsTaken()).toBe(false);
  await takeOff.click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  expect(await arrowIsTaken()).toBe(true);
});

test("words over moving pictures have a backing of their own", async ({ page }) => {
  await register(page, "Student");
  const readable = async (words: Locator) =>
    expect(await contrast(page, await style(words, "color"), await style(words, "background-color"))).toBeGreaterThan(4.5);
  await readable(page.getByText(/^Hi, /));
  await readable(page.getByRole("button", { name: "Pause motion" }));
  await page.goto("/missions/getting-in");
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 5")).toBeVisible();
  await readable(page.getByText("Right 0/5"));
  await readable(page.getByRole("button", { name: "Sound" }));
  await page.locator(".choice").first().click();
  await page.getByRole("button", { name: "Lock in answer" }).click();
  await page.getByRole("button", { name: "Next stop" }).click();
  await page.getByRole("button", { name: "Take off" }).click();
  await readable(page.getByRole("button", { name: "Skip flight" }));
  await readable(page.getByRole("button", { name: "Pause", exact: true }));
  await readable(page.getByText(/^Fish \d/));
});

test("everyone can find the accessibility page", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Accessibility" }).click();
  await expect(page.getByRole("heading", { name: "Need help, or found a problem?" })).toBeVisible();
  await expectAccessible(page);
});

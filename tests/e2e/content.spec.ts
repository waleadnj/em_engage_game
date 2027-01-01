import { expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expectAccessible, register, signIn, test } from "./helpers";

const signOut = async (page: Page) => {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();
};

async function fillStop(page: Page, number: number, name: string) {
  const stop = page.getByRole("region", { name: `Stop ${number}` });
  await stop.getByLabel("Question text").fill(`What is question ${number}?`);
  for (const [index, answer] of ["Right", "Wrong", "Worse", "Worst"].entries()) {
    await stop.getByLabel(`Answer ${index + 1}`, { exact: true }).fill(answer);
  }
  await stop.getByLabel("Answer 1 is correct").check();
  await stop.getByLabel("Explanation").fill(`Because of ${number}.`);
  await stop.getByLabel("Stop name").fill(name);
}

// Also covers players who ask for less motion: they never see a flight.
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("a trail goes from writer to publisher to student", async ({ page }) => {
  test.setTimeout(60_000);
  page.on("dialog", (dialog) => dialog.accept());
  const tag = randomUUID().slice(0, 6);
  const [stage, title] = [`Stage ${tag}`, `Trail ${tag}`];

  // A student joins, and an administrator adds a stage and moves them into it.
  const email = await register(page, "Student");
  await signOut(page);
  await signIn(page, "admin@example.test");
  await page.getByRole("link", { name: "Stages" }).click();
  await expect(page.getByRole("heading", { name: "Enrollment stages" })).toBeVisible();
  await expectAccessible(page);
  const add = page.locator("section", { hasText: "Add a stage" });
  await add.getByLabel("Name").fill(stage);
  await add.getByLabel("Description").fill("For this test.");
  await add.getByRole("button", { name: "Add stage" }).click();
  await expect(page.getByRole("heading", { name: stage })).toBeVisible();
  await page.getByRole("link", { name: "People" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Find" }).click();
  await page.getByLabel("Enrollment stage").selectOption(stage);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Save stage" }).click();
  await expect(page.getByText("Stage saved.")).toBeVisible();
  await signOut(page);

  // A writer builds a trail but can't publish it.
  await signIn(page, "writer@example.test");
  await expect(page.getByRole("heading", { name: "Trails" })).toBeVisible();
  await expect(page.getByRole("link", { name: "People" })).toBeHidden();
  await expectAccessible(page);
  await page.getByRole("button", { name: "New trail" }).click();
  await expect(page.getByRole("heading", { name: "Untitled trail" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish" })).toBeHidden();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Add a title.")).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel("Title").fill(title);
  await page.getByRole("textbox", { name: "Description" }).fill("Made by a writer.");
  await page.getByLabel(stage).check();
  await fillStop(page, 1, "Pond");
  await fillStop(page, 2, "Garden");
  const pond = page.getByRole("region", { name: "Stop 1" });
  await pond.getByLabel("Reading (optional)").fill("First paragraph.\n\n- One\n- Two");
  await pond.getByLabel("Video link (optional)").fill("https://example.com/video");
  await expect(pond.getByText("doesn't look like")).toBeVisible();
  await pond.getByLabel("Video link (optional)").fill("https://vimeo.com/123456789");
  await pond.getByLabel("Video transcript").fill("What the video says.");
  await pond.getByLabel(/It has captions/).check();
  await pond.getByLabel(/It makes sense without the picture/).check();
  // Another video has to be checked again.
  await pond.getByLabel("Video link (optional)").fill("https://vimeo.com/987654321");
  await expect(pond.getByLabel(/It has captions/)).not.toBeChecked();
  await pond.getByLabel(/It has captions/).check();
  await pond.getByLabel(/It makes sense without the picture/).check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title")).toHaveValue(title);

  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByText("Nothing here is saved.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^One$/ })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Back to editing" }).click();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Sent for review.")).toBeVisible();
  await signOut(page);

  // A publisher sends it back once, then publishes it.
  await signIn(page, "publisher@example.test");
  await page.getByRole("link", { name: "Trails" }).click();
  await page.getByRole("link", { name: title }).click();
  await page.getByLabel("What needs to change?").fill("Swap the stops.");
  await page.getByRole("button", { name: "Send back" }).click();
  await expect(page.getByText("Sent back to the writer.")).toBeVisible();
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByText("Swap the stops.")).toBeVisible();
  await page.getByRole("button", { name: "Move stop 2 up" }).click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published. Players see")).toBeVisible();
  await signOut(page);

  // The student in that stage plays it.
  await signIn(page, email);
  await expect(page.getByText(`You're in the ${stage} stage.`)).toBeVisible();
  await page.getByRole("link", { name: "Start the trail" }).first().click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("button", { name: "Start the trail" }).click();
  await expect(page.getByText("Stop 1 of 2: Garden")).toBeVisible();
  await page.getByLabel("Right", { exact: true }).check();
  await page.getByRole("button", { name: "Lock in answer" }).click();
  await page.getByRole("button", { name: "Next stop" }).click();
  await expect(page.getByText("First paragraph.")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Go to the question" }).click();
  await page.getByLabel("Wrong", { exact: true }).check();
  await page.getByRole("button", { name: "Lock in answer" }).click();
  await page.getByRole("button", { name: "See your results" }).click();
  await expect(page.getByText("+70 points")).toBeVisible();
});

import { expect } from "@playwright/test";
import { expectAccessible, register, signIn, test } from "./helpers";

// These don't need flights, and skipping them keeps the run short.
test.use({ contextOptions: { reducedMotion: "reduce" } });

test("a student manages their account from sign-up to a forgotten password", async ({ page }) => {
  test.setTimeout(60_000);
  const email = await register(page, "Student");
  const nav = page.getByRole("navigation", { name: "Main" });

  await nav.getByRole("link", { name: "History" }).click();
  await expect(page.getByText("You haven't finished a trail yet.")).toBeVisible();

  await page.goto("/missions/college-know-how");
  await page.getByRole("button", { name: "Start the trail" }).click();
  await page.getByRole("button", { name: "Go to the question" }).click();
  for (let stop = 1; stop <= 5; stop++) {
    await page.locator(".choice").first().click();
    await page.getByRole("button", { name: "Lock in answer" }).click();
    await page.getByRole("button", { name: stop === 5 ? "See your results" : "Next stop" }).click();
  }
  await expect(page.getByText(/\+\d+ points/)).toBeVisible();
  await nav.getByRole("link", { name: "History" }).click();
  await expect(page.getByText(/Finished .* for \d+ points/)).toBeVisible();
  await expectAccessible(page);

  await nav.getByRole("link", { name: "Leaderboard" }).click();
  await expect(page.getByText("You're not on the leaderboard")).toBeVisible();
  await page.getByRole("link", { name: "Join in Settings" }).click();
  await expect(page.getByLabel("Let other students see")).not.toBeChecked();
  await expectAccessible(page);
  await page.getByRole("textbox", { name: "Display name" }).fill("Night Heron");
  await page.getByLabel("Let other students see").check();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Let other students see")).toBeChecked();
  await nav.getByRole("link", { name: "Leaderboard" }).click();
  await expect(page.getByRole("row", { name: /Night Heron \(you\) \d+/ })).toBeVisible();
  await expectAccessible(page);

  await nav.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Current password").fill("not-my-password");
  await page.getByLabel("New password").fill("second-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password isn't right.")).toBeVisible();
  await page.getByLabel("Current password").fill("quest-local-only");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();
  await expect(page.getByLabel("Current password")).toHaveValue("");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  // Both pages have an Email box, so make sure this is the second one.
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If that email has an account")).toBeVisible();
  await page.getByRole("link", { name: "Open the test outbox" }).click();
  await page.getByRole("link", { name: `Reset password for ${email}` }).click();
  await page.getByLabel("New password").fill("quest-local-only");
  const link = page.url();
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  await page.goto(link);
  await page.getByLabel("New password").fill("third-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("already used")).toBeVisible();
  await signIn(page, email);
  await expect(page.getByRole("heading", { name: /^Level \d/ })).toBeVisible();
});

test("an administrator removes someone's information on request", async ({ page }) => {
  const email = await register(page, "Student");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Create account" })).toBeVisible();
  await signIn(page, "admin@example.test");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.goto(`/admin/people?email=${email}`);
  await page.getByText("Remove this person's information").click();
  await expectAccessible(page);
  await page.getByLabel("Type their email to confirm").fill("wrong@example.test");
  await page.getByRole("button", { name: "Remove information" }).click();
  await expect(page.getByText("Nothing was removed.")).toBeVisible();
  await page.getByLabel("Type their email to confirm").fill(email);
  await page.getByRole("button", { name: "Remove information" }).click();
  await expect(page.getByText("Their personal information was removed.")).toBeVisible();
  expect(page.url()).not.toContain("example.test");
  await page.goto(`/admin/people?email=${email}`);
  await expect(page.getByText("No confirmed account uses that email.")).toBeVisible();
});

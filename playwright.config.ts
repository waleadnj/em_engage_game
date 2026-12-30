import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const baseURL = `http://localhost:${port}`;

/** Runs against a production build (npm run build first) and its own database. */
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL,
    // Set CHROMIUM_PATH to use an installed Chromium instead of Playwright's own download.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  reporter: "list",
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx prisma migrate deploy && npm run db:seed && npx next start -p ${port}`,
    url: `${baseURL}/api/health`,
    env: {
      APP_ENV: "development",
      APP_URL: baseURL,
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgresql://quest:quest@localhost:5432/college_quest_e2e",
      BETTER_AUTH_SECRET: "e2e-only-secret-e2e-only-secret-000000",
      EMAIL_ADAPTER: "dev-outbox",
      // Lets each test act as a separate visitor, so sign-in limits don't affect other tests.
      TRUSTED_IP_HEADER: "x-test-ip",
    },
  },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/{unit,integration}/**/*.test.ts"],
    globalSetup: "tests/integration/global-setup.ts",
    // Integration tests share one database.
    fileParallelism: false,
    env: {
      APP_ENV: "development",
      APP_URL: "http://localhost:3000",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://quest:quest@localhost:5432/college_quest_test",
      BETTER_AUTH_SECRET: "test-only-secret-test-only-secret-0000",
      EMAIL_ADAPTER: "dev-outbox",
    },
  },
});

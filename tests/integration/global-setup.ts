import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";

export default function setup(project: TestProject) {
  const url = project.config.env.DATABASE_URL!;
  // Tests empty every table, so refuse anything that isn't clearly a test database.
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("The test database name must end in _test.");
  execFileSync("npx", ["prisma", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
}

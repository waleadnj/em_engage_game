import { describe, expect, it } from "vitest";
import { parseConfig } from "@/lib/config";
import { onboardingSchema } from "@/lib/validation";
import { homePath } from "@/server/permissions";
import { badgeCriteriaSchema } from "@/server/services/badge-rules";
import { missions, questions } from "../../prisma/sample-content";

const env = {
  APP_ENV: "development",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://x",
  BETTER_AUTH_SECRET: "s".repeat(32),
  EMAIL_ADAPTER: "dev-outbox",
};

describe("configuration", () => {
  it("accepts a development setup", () => {
    expect(parseConfig(env)).toMatchObject({ APP_ENV: "development", CRM_ADAPTER: "mock" });
  });

  it("assumes production when the environment is not named, and refuses development features", () => {
    expect(() => parseConfig({ ...env, APP_ENV: undefined })).toThrow(/dev-outbox is not allowed/);
  });

  it("refuses a CRM connection that does not exist", () => {
    expect(() => parseConfig({ ...env, CRM_ADAPTER: "slate" })).toThrow(/CRM_ADAPTER/);
  });

  it("never prints a value", () => {
    expect(() => parseConfig({ ...env, BETTER_AUTH_SECRET: "leaky" })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("leaky") }),
    );
  });
});

describe("onboarding input", () => {
  const schema = onboardingSchema(2026);
  it("treats a blank graduation year as not given", () => {
    expect(schema.parse({ graduationYear: "", interests: [], consent: "yes" }).graduationYear).toBeUndefined();
  });
  it("requires consent and known interests", () => {
    expect(schema.safeParse({ interests: [], consent: null }).success).toBe(false);
    expect(schema.safeParse({ interests: ["<b>"], consent: "yes" }).success).toBe(false);
  });
});

it("rejects unknown badge rules", () => {
  expect(badgeCriteriaSchema.safeParse({ type: "run_code", code: "x" }).success).toBe(false);
});

it("sends each role to its own home", () => {
  const actor = { id: "1", name: "A", onboarded: true };
  expect(homePath({ ...actor, role: "STUDENT" })).toBe("/dashboard");
  expect(homePath({ ...actor, role: "STUDENT", onboarded: false })).toBe("/onboarding");
  expect(homePath({ ...actor, role: "SYSTEM_ADMIN" })).toBe("/admin");
  expect(homePath({ ...actor, role: "COUNSELOR" })).toBe("/no-access");
});

it("has enough sample questions for every mission", () => {
  for (const mission of missions) {
    const count = mission.questionCategories.reduce((sum, category) => sum + (questions[category]?.length ?? 0), 0);
    expect(count).toBeGreaterThanOrEqual(5);
  }
});

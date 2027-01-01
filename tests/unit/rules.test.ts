import { describe, expect, it } from "vitest";
import { parseConfig } from "@/lib/config";
import { badgeSchema, levelSchema, onboardingSchema } from "@/lib/validation";
import { smtpOptions } from "@/server/integrations/email";
import { homePath } from "@/server/permissions";
import { badgeCriteriaSchema } from "@/lib/badge-rules";
import { findProblems, newTrail, parseVideo, trailContentSchema, type TrailContent } from "@/lib/trail-content";
import { missions, moreMissions } from "../../prisma/sample-content";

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

  it("allows production with email off or fully set up", () => {
    const live = { ...env, APP_ENV: "production", APP_URL: "https://quest.example.edu", TRUSTED_IP_HEADER: "x-real-ip" };
    expect(parseConfig({ ...live, EMAIL_ADAPTER: "off", SMTP_HOST: "", EMAIL_FROM: "", SMTP_PORT: "" }).EMAIL_ADAPTER).toBe("off");
    const smtp = { ...live, EMAIL_ADAPTER: "smtp", SMTP_HOST: "smtp.example.edu", EMAIL_FROM: "quest@example.edu" };
    expect(smtpOptions(parseConfig(smtp))).toMatchObject({ port: 587, secure: false, requireTLS: true });
    expect(smtpOptions(parseConfig({ ...smtp, SMTP_PORT: "465" }))).toMatchObject({ secure: true });
    expect(() => parseConfig({ ...smtp, SMTP_HOST: "" })).toThrow(/SMTP_HOST/);
    expect(() => parseConfig({ ...smtp, SMTP_USER: "me" })).toThrow(/SMTP_PASSWORD/);
    expect(() => parseConfig({ ...smtp, EMAIL_FROM: "nobody" })).toThrow(/EMAIL_FROM/);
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

describe("the badge form", () => {
  const form = { name: " Star ", description: "Do it.", icon: "star", type: "places_found", count: "7" };
  it("keeps only what the chosen rule needs", () => {
    expect(badgeSchema.parse(form)).toEqual({ name: "Star", description: "Do it.", icon: "star", criteria: { type: "places_found", count: 7 } });
    expect(badgeSchema.parse({ ...form, type: "map_explored", map: "galloway" }).criteria).toEqual({ type: "map_explored", mapId: "galloway" });
  });
  it("explains a missing or impossible value", () => {
    const messages = (change: object) => badgeSchema.safeParse({ ...form, ...change }).error?.issues.map((issue) => issue.message);
    expect(messages({ count: "lots" })).toEqual(["Enter how many as a number."]);
    expect(messages({ type: "quiz_score", percent: "120" })).toEqual(["Use 100 or less for the score."]);
    expect(messages({ type: "trail_completed" })).toEqual(["Choose a trail."]);
    expect(levelSchema.safeParse({ name: "X", minimumPoints: "1.5" }).success).toBe(false);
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
  expect(homePath({ ...actor, role: "CONTENT_AUTHOR" })).toBe("/admin/trails");
  expect(homePath({ ...actor, role: "COUNSELOR" })).toBe("/no-access");
});

describe("video links", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abcdefghijk&t=30", "https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&autoplay=1&cc_load_policy=1"],
    ["https://youtu.be/abcdefghijk?si=x", "https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&autoplay=1&cc_load_policy=1"],
    ["https://m.youtube.com/shorts/abcdefghijk", "https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&autoplay=1&cc_load_policy=1"],
    ["https://vimeo.com/123456789", "https://player.vimeo.com/video/123456789?dnt=1&autoplay=1"],
    ["https://vimeo.com/123456789/ab12cd", "https://player.vimeo.com/video/123456789?dnt=1&autoplay=1&h=ab12cd"],
  ])("accepts %s", (link, embedUrl) => expect(parseVideo(link)?.embedUrl).toBe(embedUrl));

  it.each([
    "http://www.youtube.com/watch?v=abcdefghijk",
    "https://youtube.com.evil.example/watch?v=abcdefghijk",
    "https://evil.example/?u=youtube.com",
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/",
    "javascript:alert(1)",
    "not a link",
  ])("refuses %s", (link) => expect(parseVideo(link)).toBeNull());
});

describe("publishing checks", () => {
  const ready = (): TrailContent => ({ ...structuredClone(missions[0]!.content), stageIds: [crypto.randomUUID()] });

  it("passes the sample trails", () => {
    expect(findProblems(ready())).toEqual([]);
    expect(findProblems({ ...missions[1]!.content, stageIds: [] })).toEqual([]);
    for (const { content } of moreMissions) expect(findProblems({ ...content, stageIds: [crypto.randomUUID()] })).toEqual([]);
  });

  it("lists what a new trail still needs", () => {
    const messages = findProblems(newTrail()).map((problem) => problem.message);
    expect(messages).toEqual(expect.arrayContaining(["Add a title.", "Name the stop.", "Mark the correct answer."]));
  });

  it("requires a transcript, captions and a spoken version with a video", () => {
    const content = ready();
    content.stops[1]!.videoUrl = "https://vimeo.com/123456789";
    expect(findProblems(content)).toEqual(
      ["transcript", "captions", "without the picture"].map((word) => ({ where: "Stop 2 (Lecture hall)", message: expect.stringContaining(word) })),
    );
    Object.assign(content.stops[1]!, { transcript: "Hello.", captionsChecked: true, descriptionChecked: true });
    expect(findProblems(content)).toEqual([]);
  });

  it("still reads trails saved before videos had to be checked", () => {
    const old = JSON.parse(JSON.stringify(ready()));
    for (const stop of old.stops) {
      delete stop.captionsChecked;
      delete stop.descriptionChecked;
    }
    expect(trailContentSchema.parse(old).stops[0]).toMatchObject({ captionsChecked: false, descriptionChecked: false });
  });
});

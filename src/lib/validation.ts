import { z } from "zod";
import { BADGE_ICON_NAMES, badgeCriteriaSchema, RULE_TYPES, RULES } from "@/lib/badge-rules";
import { INTEREST_KEYS } from "@/lib/interests";

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters for your display name.")
  .max(24, "Use 24 characters or fewer for your display name.")
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _'-]*$/u, "Use letters, numbers, spaces, hyphens and apostrophes only.");

export const PRIVACY_NOTICE_VERSION = "sample-1";

const checkbox = z.preprocess((value) => value === "yes", z.boolean());

function profileFields(currentYear: number) {
  return {
    graduationYear: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce
        .number()
        .int()
        .min(currentYear - 1)
        .max(currentYear + 6)
        .optional(),
    ),
    interests: z.array(z.enum(INTEREST_KEYS)).max(INTEREST_KEYS.length),
    leaderboardOptIn: checkbox,
  };
}

export const profileSchema = (currentYear = new Date().getFullYear()) =>
  z.object({ name: displayNameSchema, ...profileFields(currentYear) });

export function onboardingSchema(currentYear = new Date().getFullYear()) {
  return z.object({
    ...profileFields(currentYear),
    consent: z.literal("yes", { error: "Please confirm that you have read the privacy notice." }),
  });
}

export const idSchema = z.uuid();
export const directionSchema = z.enum(["up", "down"]);

export const stageSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Name the stage.").max(30, "Use 30 characters or fewer for the name."),
  description: z.string().trim().min(1, "Describe the stage.").max(160, "Use 160 characters or fewer for the description."),
});

const whole = (label: string, min: number, max: number) =>
  z.coerce.number({ error: `Enter ${label} as a number.` }).int(`Enter ${label} as a whole number.`).min(min, `Use at least ${min} for ${label}.`).max(max, `Use ${max} or less for ${label}.`);

/** Turns the badge form's fields into one rule. */
export const badgeSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, "Name the badge.").max(40, "Use 40 characters or fewer for the name."),
    description: z.string().trim().min(1, "Say how it's earned.").max(160, "Use 160 characters or fewer for the description."),
    icon: z.enum(BADGE_ICON_NAMES),
    type: z.enum(RULE_TYPES),
    // The form sends only the one its rule needs.
    count: z.unknown().optional(),
    percent: z.unknown().optional(),
    trail: z.unknown().optional(),
    map: z.unknown().optional(),
  })
  .transform(({ type, count, percent, trail, map, ...badge }, ctx) => {
    const needs = RULES[type].needs;
    const value = {
      count: () => whole("how many", 1, 100).safeParse(count),
      percent: () => whole("the score", 1, 100).safeParse(percent),
      trail: () => z.uuid("Choose a trail.").safeParse(trail),
      map: () => slugSchema.safeParse(map),
    }[needs]();
    if (!value.success) {
      ctx.addIssue({ code: "custom", message: value.error.issues[0]!.message });
      return z.NEVER;
    }
    const key = { count: "count", percent: "minPercent", trail: "missionId", map: "mapId" }[needs];
    return { ...badge, criteria: badgeCriteriaSchema.parse({ type, [key]: value.data }) };
  });

export const levelSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Name the level.").max(30, "Use 30 characters or fewer for the name."),
  minimumPoints: whole("the points", 0, 100_000),
});

export const contactEmailSchema = z.union([z.literal(""), z.email("Enter a full email address, or leave it blank.").max(254)]);

export const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);

export const placeSchema = z.object({ mapId: slugSchema, placeId: slugSchema, solved: z.boolean() });

export const answerSchema = z.object({
  attemptId: z.uuid(),
  questionId: z.uuid(),
  optionId: z.uuid(),
});

export const attemptIdSchema = z.uuid();

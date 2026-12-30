import { z } from "zod";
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

export const contactEmailSchema = z.union([z.literal(""), z.email("Enter a full email address, or leave it blank.").max(254)]);

export const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);

export const placeSchema = z.object({ mapId: slugSchema, placeId: slugSchema, solved: z.boolean() });

export const answerSchema = z.object({
  attemptId: z.uuid(),
  questionId: z.uuid(),
  optionId: z.uuid(),
});

export const attemptIdSchema = z.uuid();

import { z } from "zod";
import { INTEREST_KEYS } from "@/lib/interests";

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Use at least 2 characters for your display name.")
  .max(24, "Use 24 characters or fewer for your display name.")
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _'-]*$/u, "Use letters, numbers, spaces, hyphens and apostrophes only.");

export const PRIVACY_NOTICE_VERSION = "sample-1";

export function onboardingSchema(currentYear = new Date().getFullYear()) {
  return z.object({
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
    consent: z.literal("yes", { error: "Please confirm that you have read the privacy notice." }),
  });
}

export const slugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);

export const answerSchema = z.object({
  attemptId: z.uuid(),
  questionId: z.uuid(),
  optionId: z.uuid(),
});

export const attemptIdSchema = z.uuid();

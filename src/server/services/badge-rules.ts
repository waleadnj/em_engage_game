import { z } from "zod";

/** Badge criteria are data chosen from these rule types. Admins never write code. */
export const badgeCriteriaSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("missions_completed"), count: z.number().int().positive() }),
  z.object({ type: z.literal("quiz_score"), minPercent: z.number().int().min(1).max(100) }),
]);
export type BadgeCriteria = z.infer<typeof badgeCriteriaSchema>;

export type BadgeFacts = { missionsCompleted: number; bestQuizPercent: number };

export function meetsCriteria(criteria: BadgeCriteria, facts: BadgeFacts): boolean {
  switch (criteria.type) {
    case "missions_completed":
      return facts.missionsCompleted >= criteria.count;
    case "quiz_score":
      return facts.bestQuizPercent >= criteria.minPercent;
  }
}

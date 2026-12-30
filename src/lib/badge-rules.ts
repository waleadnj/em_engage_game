import { z } from "zod";

/** Badge rules are data chosen from these types. Staff never write code. Fish never count: they're only for fun. */
export const badgeCriteriaSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("missions_completed"), count: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("trail_completed"), missionId: z.uuid() }),
  z.object({ type: z.literal("quiz_score"), minPercent: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("places_found"), count: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("clues_solved"), count: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("map_explored"), mapId: z.string().regex(/^[a-z0-9-]{1,80}$/) }),
]);
export type BadgeCriteria = z.infer<typeof badgeCriteriaSchema>;
export type RuleType = BadgeCriteria["type"];

/** How each rule reads in the editor, and what it needs. */
export const RULES: Record<RuleType, { label: string; needs: "count" | "percent" | "trail" | "map" }> = {
  missions_completed: { label: "Finish a number of trails", needs: "count" },
  trail_completed: { label: "Finish one particular trail", needs: "trail" },
  quiz_score: { label: "Score well on any trail", needs: "percent" },
  places_found: { label: "Find a number of campus places", needs: "count" },
  clues_solved: { label: "Solve a number of campus clues", needs: "count" },
  map_explored: { label: "Find every place on a campus map", needs: "map" },
};
export const RULE_TYPES = Object.keys(RULES) as [RuleType, ...RuleType[]];

/** Badges that can't be earned while the campus map is off. */
export const needsCampus = ({ type }: BadgeCriteria) => ["places_found", "clues_solved", "map_explored"].includes(type);

export const BADGE_ICONS = {
  star: "Star",
  feather: "Feather",
  book: "Book",
  trophy: "Trophy",
  compass: "Compass",
  pin: "Map pin",
  tree: "Pine tree",
  heart: "Heart",
} as const;
export type BadgeIconName = keyof typeof BADGE_ICONS;
export const BADGE_ICON_NAMES = Object.keys(BADGE_ICONS) as [BadgeIconName, ...BadgeIconName[]];

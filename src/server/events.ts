import type { Tx } from "@/lib/db";

/** The complete list of tracked events. Definitions: docs/event-taxonomy.md. */
export type EventName =
  | "account_registered"
  | "parent_account_registered"
  | "onboarding_completed"
  | "mission_started"
  | "mission_completed"
  | "quiz_started"
  | "quiz_completed"
  | "badge_earned"
  | "level_reached"
  | "leaderboard_opt_in_changed"
  | "place_found"
  | "place_clue_solved";

export async function recordEvent(
  tx: Tx,
  userId: string,
  eventName: EventName,
  related?: { type: "Mission" | "Badge" | "Level" | "Place"; id: string },
) {
  await tx.engagementEvent.create({
    data: { userId, eventName, relatedEntityType: related?.type, relatedEntityId: related?.id },
  });
}

import type { Tx } from "@/lib/db";
import type { Actor } from "@/server/permissions";

type Action =
  | "trail_published"
  | "trail_hidden"
  | "trail_shown"
  | "trail_sent_back"
  | "draft_discarded"
  | "stage_created"
  | "stage_updated"
  | "stage_deleted"
  | "role_granted"
  | "student_stage_changed"
  | "reset_link_created"
  | "person_removed"
  | "player_name_reset"
  | "contact_email_changed"
  | "place_published"
  | "place_hidden"
  | "place_shown"
  | "place_sent_back"
  | "place_draft_discarded"
  | "badge_saved"
  | "badge_retired"
  | "badge_restored"
  | "badge_deleted"
  | "level_saved"
  | "level_deleted"
  | "campus_turned_on"
  | "campus_turned_off"
  | "flights_turned_on"
  | "flights_turned_off";

/** Summaries name the thing that changed. Never include emails, names of people, or full records. */
export async function recordAudit(
  tx: Tx,
  actor: Actor,
  action: Action,
  entity: { type: "Mission" | "Stage" | "User" | "SiteSettings" | "Place" | "Badge" | "Level"; id: string },
  summary: string,
) {
  await tx.auditLog.create({
    data: { actorUserId: actor.id, action, entityType: entity.type, entityId: entity.id, summary },
  });
}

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
  | "person_removed"
  | "player_name_reset"
  | "contact_email_changed"
  | "campus_turned_on"
  | "campus_turned_off"
  | "flights_turned_on"
  | "flights_turned_off";

/** Summaries name the thing that changed. Never include emails, names of people, or full records. */
export async function recordAudit(
  tx: Tx,
  actor: Actor,
  action: Action,
  entity: { type: "Mission" | "Stage" | "User" | "SiteSettings"; id: string },
  summary: string,
) {
  await tx.auditLog.create({
    data: { actorUserId: actor.id, action, entityType: entity.type, entityId: entity.id, summary },
  });
}

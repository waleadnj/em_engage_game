import type { Role } from "@/generated/prisma/enums";
import { AppError } from "@/lib/errors";

export type Actor = { id: string; name: string; role: Role; onboarded: boolean };

const PERMISSIONS = {
  "game:play": ["STUDENT", "PARENT"],
  "report:aggregate": ["CONTENT_ADMIN", "SYSTEM_ADMIN"],
  "content:write": ["CONTENT_AUTHOR", "CONTENT_ADMIN", "SYSTEM_ADMIN"],
  "content:publish": ["CONTENT_ADMIN", "SYSTEM_ADMIN"],
  "people:manage": ["SYSTEM_ADMIN"],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(actor: Pick<Actor, "role">, permission: Permission): boolean {
  return (PERMISSIONS[permission] as Role[]).includes(actor.role);
}

/** Every service function calls this first. Hiding a link is not access control. */
export function requirePermission(actor: Actor, permission: Permission): void {
  if (!can(actor, permission)) throw new AppError("FORBIDDEN", "You don't have access to this.");
}

export function homePath(actor: Actor): string {
  if (can(actor, "report:aggregate")) return "/admin";
  if (can(actor, "content:write")) return "/admin/trails";
  if (!can(actor, "game:play")) return "/no-access";
  return actor.onboarded ? "/dashboard" : "/onboarding";
}

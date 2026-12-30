import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { ROLE_LABELS } from "@/lib/roles";
import { recordAudit } from "@/server/audit";
import { requirePermission, type Actor } from "@/server/permissions";

const person = { id: true, name: true, email: true, role: true, studentProfile: { select: { stageId: true } } } as const;

export async function listStaff(actor: Actor) {
  requirePermission(actor, "people:manage");
  return db.user.findMany({
    where: { role: { notIn: ["STUDENT", "PARENT"] }, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: person,
  });
}

/** Exact email only, so this can't be used to browse students. */
export async function findPerson(actor: Actor, email: string) {
  requirePermission(actor, "people:manage");
  return db.user.findFirst({
    where: { email: email.trim().toLowerCase(), status: "ACTIVE", emailVerified: true },
    select: person,
  });
}

export async function changeRole(actor: Actor, userId: string, role: Role) {
  requirePermission(actor, "people:manage");
  if (userId === actor.id) throw new AppError("INVALID", "You can't change your own role. Ask another administrator.");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: userId, status: "ACTIVE", emailVerified: true } });
    if (!user) throw new AppError("NOT_FOUND", "We couldn't find that account.");
    if (user.role === role) return;
    await tx.user.update({ where: { id: userId }, data: { role } });
    await recordAudit(
      tx,
      actor,
      "role_granted",
      { type: "User", id: userId },
      `From ${ROLE_LABELS[user.role]} to ${ROLE_LABELS[role]}`,
    );
  });
}

export async function changeStudentStage(actor: Actor, userId: string, stageId: string) {
  requirePermission(actor, "people:manage");
  await db.$transaction(async (tx) => {
    const stage = await tx.stage.findUnique({ where: { id: stageId } });
    if (!stage) throw new AppError("NOT_FOUND", "That stage was deleted. Reload the page.");
    const { count } = await tx.studentProfile.updateMany({ where: { userId }, data: { stageId } });
    if (count === 0) throw new AppError("INVALID", "This person hasn't finished signing up as a student yet.");
    await recordAudit(tx, actor, "student_stage_changed", { type: "User", id: userId }, `To ${stage.name}`);
  });
}

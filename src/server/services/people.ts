import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Role } from "@/generated/prisma/enums";
import { config, emailIsOn } from "@/lib/config";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { ROLE_LABELS } from "@/lib/roles";
import { recordAudit } from "@/server/audit";
import { RESET_LINK_SECONDS } from "@/server/auth";
import { requirePermission, type Actor } from "@/server/permissions";
import { listLeaders } from "@/server/services/leaderboard";

const person = { id: true, name: true, email: true, role: true, studentProfile: { select: { stageId: true } } } as const;

export async function listStaff(actor: Actor) {
  requirePermission(actor, "people:manage");
  return db.user.findMany({
    where: { role: { notIn: ["STUDENT", "PARENT"] }, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: person,
  });
}

/** An unconfirmed email might belong to someone else. With email off, nobody can confirm one. */
const reachable = () => ({ status: "ACTIVE" as const, ...(emailIsOn() && { emailVerified: true }) });

/** Exact email only, so this can't be used to browse students. */
export async function findPerson(actor: Actor, email: string) {
  requirePermission(actor, "people:manage");
  return db.user.findFirst({
    where: { email: email.trim().toLowerCase(), ...reachable() },
    select: person,
  });
}

export async function changeRole(actor: Actor, userId: string, role: Role) {
  requirePermission(actor, "people:manage");
  if (userId === actor.id) throw new AppError("INVALID", "You can't change your own role. Ask another administrator.");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: userId, ...reachable() } });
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

/** For sites without email: a one-time link that an administrator passes on. Making another cancels the last one. */
export async function createResetLink(actor: Actor, userId: string): Promise<string> {
  requirePermission(actor, "people:manage");
  if (emailIsOn()) throw new AppError("INVALID", "This site sends reset links by email. Ask them to choose Forgot your password.");
  const token = randomBytes(24).toString("base64url");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: userId, ...reachable() } });
    if (!user) throw new AppError("NOT_FOUND", "We couldn't find that account.");
    const ours = "reset-password:";
    await tx.verification.deleteMany({ where: { value: userId, identifier: { startsWith: ours } } });
    // The form Better Auth looks for when someone saves a new password.
    await tx.verification.create({
      data: { id: randomUUID(), identifier: ours + token, value: userId, expiresAt: new Date(Date.now() + RESET_LINK_SECONDS * 1000) },
    });
    await recordAudit(tx, actor, "reset_link_created", { type: "User", id: userId }, "Password reset link made");
  });
  return `${config().APP_URL}/reset-password?token=${token}`;
}

/** This week's leaderboard with the IDs needed to act on a name. */
export async function listLeadersForReview(actor: Actor) {
  requirePermission(actor, "people:manage");
  return listLeaders();
}

/** For an unsuitable display name: replaces it and takes the student off the leaderboard. */
export async function resetPlayerName(actor: Actor, userId: string) {
  requirePermission(actor, "people:manage");
  await db.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: userId, status: "ACTIVE", role: "STUDENT" },
      data: { name: `Player ${randomInt(1000, 10_000)}` },
    });
    if (count === 0) throw new AppError("NOT_FOUND", "We couldn't find that student.");
    await tx.studentProfile.updateMany({ where: { userId }, data: { leaderboardOptIn: false } });
    await recordAudit(tx, actor, "player_name_reset", { type: "User", id: userId }, "Display name reset, leaderboard off");
  });
}

/**
 * Handles a request to remove someone's information. Everything that says who they are goes.
 * Points, completions and events stay, tied only to an empty marker, so totals remain right.
 */
export async function removePerson(actor: Actor, userId: string, confirmEmail: string) {
  requirePermission(actor, "people:manage");
  if (userId === actor.id) throw new AppError("INVALID", "You can't remove your own account.");
  await db.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id: userId, status: { not: "DELETED" } } });
    if (!user) throw new AppError("NOT_FOUND", "We couldn't find that account.");
    if (user.role !== "STUDENT" && user.role !== "PARENT") {
      throw new AppError("INVALID", "This is a staff account. Change its role to Student or Parent first.");
    }
    if (confirmEmail.trim().toLowerCase() !== user.email) {
      throw new AppError("INVALID", "That email doesn't match. Nothing was removed.");
    }
    await tx.session.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.studentProfile.deleteMany({ where: { userId } });
    await tx.consentRecord.deleteMany({ where: { userId } });
    await tx.quizAnswer.deleteMany({ where: { attempt: { userId } } });
    // Unused sign-up and password links hold either the email or the user ID.
    await tx.verification.deleteMany({ where: { OR: [{ identifier: user.email }, { value: userId }] } });
    await tx.devEmail.deleteMany({ where: { to: user.email } });
    await tx.user.update({
      where: { id: userId },
      data: {
        name: "Removed player",
        email: `removed-${userId}@removed.invalid`,
        emailVerified: false,
        image: null,
        status: "DELETED",
      },
    });
    await recordAudit(tx, actor, "person_removed", { type: "User", id: userId }, "Personal information removed on request");
  });
}

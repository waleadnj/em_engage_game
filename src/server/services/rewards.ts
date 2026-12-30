import { findMap } from "@/content/campus-maps";
import { db } from "@/lib/db";
import { badgeCriteriaSchema, type BadgeCriteria, type BadgeIconName } from "@/lib/badge-rules";
import { AppError } from "@/lib/errors";
import { mostPoints, trailContentSchema } from "@/lib/trail-content";
import { recordAudit } from "@/server/audit";
import { requirePermission, type Actor } from "@/server/permissions";
import { awardToAll, keepLevelsReached } from "@/server/services/awards";

// ---------- Badges ----------

export async function listBadges(actor: Actor) {
  requirePermission(actor, "content:publish");
  const badges = await db.badge.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { awards: true } } } });
  return badges.map(({ id, name, description, icon, status, criteria, _count }) => ({
    id,
    name,
    description,
    icon: icon as BadgeIconName,
    retired: status !== "PUBLISHED",
    criteria: badgeCriteriaSchema.parse(criteria),
    earnedBy: _count.awards,
  }));
}
export type BadgeForEditing = Awaited<ReturnType<typeof listBadges>>[number];

/** Trails a badge can be tied to: any that players can see or have seen. */
export async function listTrailChoices(actor: Actor) {
  requirePermission(actor, "content:publish");
  const missions = await db.mission.findMany({
    where: { publishedVersionId: { not: null } },
    orderBy: { displayOrder: "asc" },
    include: { publishedVersion: true },
  });
  return missions.map(({ id, publishedVersion }) => ({ id, title: trailContentSchema.parse(publishedVersion!.content).title }));
}

type BadgeInput = { id?: string | undefined; name: string; description: string; icon: BadgeIconName; criteria: BadgeCriteria };

/** Saves a badge and gives it to everyone who already meets its rule. Nobody loses one they hold. */
export async function saveBadge(actor: Actor, input: BadgeInput): Promise<{ awarded: number }> {
  requirePermission(actor, "content:publish");
  const { id, ...data } = input;
  const taken = await db.badge.count({ where: { name: { equals: data.name, mode: "insensitive" }, ...(id && { id: { not: id } }) } });
  if (taken > 0) throw new AppError("INVALID", "Another badge already has that name.");
  const { criteria } = data;
  if (criteria.type === "trail_completed" && !(await db.mission.count({ where: { id: criteria.missionId, publishedVersionId: { not: null } } }))) {
    throw new AppError("INVALID", "Choose a trail that has been published.");
  }
  if (criteria.type === "map_explored" && !findMap(criteria.mapId)) throw new AppError("INVALID", "Choose a campus map.");

  return db.$transaction(async (tx) => {
    let badge;
    if (id) {
      if ((await tx.badge.count({ where: { id } })) === 0) throw new AppError("NOT_FOUND", "That badge was deleted. Reload the page.");
      badge = await tx.badge.update({ where: { id }, data });
    } else badge = await tx.badge.create({ data: { ...data, status: "PUBLISHED" } });
    await recordAudit(tx, actor, "badge_saved", { type: "Badge", id: badge.id }, data.name);
    return { awarded: badge.status === "PUBLISHED" ? await awardToAll(tx, { id: badge.id, criteria }) : 0 };
  });
}

/** A retired badge can't be earned any more. Players who have it keep it. */
export async function setBadgeRetired(actor: Actor, id: string, retired: boolean) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const badge = await tx.badge.findUnique({ where: { id } });
    if (!badge) throw new AppError("NOT_FOUND", "That badge was deleted. Reload the page.");
    await tx.badge.update({ where: { id }, data: { status: retired ? "ARCHIVED" : "PUBLISHED" } });
    await recordAudit(tx, actor, retired ? "badge_retired" : "badge_restored", { type: "Badge", id }, badge.name);
    if (!retired) await awardToAll(tx, { id, criteria: badgeCriteriaSchema.parse(badge.criteria) });
  });
}

export async function deleteBadge(actor: Actor, id: string) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const badge = await tx.badge.findUnique({ where: { id }, include: { _count: { select: { awards: true } } } });
    if (!badge) return;
    if (badge._count.awards > 0) throw new AppError("INVALID", "Players have earned this badge, so it can only be retired.");
    await tx.badge.delete({ where: { id } });
    await recordAudit(tx, actor, "badge_deleted", { type: "Badge", id }, badge.name);
  });
}

// ---------- Levels ----------

export async function listLevels(actor: Actor) {
  requirePermission(actor, "content:publish");
  const [levels, missions] = await Promise.all([
    db.level.findMany({ orderBy: { minimumPoints: "asc" }, include: { _count: { select: { reached: true } } } }),
    db.mission.findMany({ where: { status: "PUBLISHED" }, include: { publishedVersion: true } }),
  ]);
  const trails = missions.map(({ publishedVersion }) => trailContentSchema.parse(publishedVersion!.content));
  const students = trails.filter((trail) => trail.audience === "STUDENT");
  return {
    levels: levels.map(({ id, name, minimumPoints, _count }) => ({ id, name, minimumPoints, reachedBy: _count.reached })),
    /** Everything a student could earn from the trails that are live now, across all stages. */
    available: students.reduce((sum, trail) => sum + mostPoints(trail), 0),
    trailCount: students.length,
  };
}

export async function saveLevel(actor: Actor, input: { id?: string | undefined; name: string; minimumPoints: number }) {
  requirePermission(actor, "content:publish");
  const { id, ...data } = input;
  await db.$transaction(async (tx) => {
    // One change at a time, so the checks below still hold when it saves.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('levels'))`;
    const levels = await tx.level.findMany({ orderBy: { minimumPoints: "asc" } });
    const others = levels.filter((level) => level.id !== id);
    if (id && others.length === levels.length) throw new AppError("NOT_FOUND", "That level was deleted. Reload the page.");
    if (others.some((level) => level.name.toLowerCase() === data.name.toLowerCase())) {
      throw new AppError("INVALID", "Another level already has that name.");
    }
    const isFirst = levels.length === 0 || levels[0]!.id === id;
    if (isFirst && data.minimumPoints !== 0) throw new AppError("INVALID", "The first level always starts at 0, so everyone has one.");
    if (!isFirst && data.minimumPoints < 1) throw new AppError("INVALID", "Give this level at least 1 point.");
    if (others.some((level) => level.minimumPoints === data.minimumPoints)) {
      throw new AppError("INVALID", "Another level already starts at that number of points.");
    }
    await keepLevelsReached(tx);
    const level = id ? await tx.level.update({ where: { id }, data }) : await tx.level.create({ data });
    await keepLevelsReached(tx);
    await recordAudit(tx, actor, "level_saved", { type: "Level", id: level.id }, `${data.name}, ${data.minimumPoints} points`);
  });
}

export async function deleteLevel(actor: Actor, id: string) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('levels'))`;
    await keepLevelsReached(tx);
    const level = await tx.level.findUnique({ where: { id }, include: { _count: { select: { reached: true } } } });
    if (!level) return;
    if (level.minimumPoints === 0) throw new AppError("INVALID", "The first level can't be deleted. Everyone starts there.");
    if (level._count.reached > 0) throw new AppError("INVALID", "Players have reached this level. Rename it instead.");
    await tx.level.delete({ where: { id } });
    await recordAudit(tx, actor, "level_deleted", { type: "Level", id }, level.name);
  });
}

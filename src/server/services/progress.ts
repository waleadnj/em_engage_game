import { badgeCriteriaSchema, needsCampus, type BadgeIconName } from "@/lib/badge-rules";
import { db, type Tx } from "@/lib/db";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { getSettings } from "@/server/services/settings";

async function totalPoints(tx: Tx, userId: string): Promise<number> {
  const { _sum } = await tx.pointTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return _sum.amount ?? 0;
}

/** Records any levels now reached and returns the highest new one. */
export async function awardLevels(tx: Tx, userId: string): Promise<string | null> {
  const levels = await tx.level.findMany({
    where: { minimumPoints: { lte: await totalPoints(tx, userId) }, reached: { none: { userId } } },
    orderBy: { minimumPoints: "asc" },
  });
  let highest: string | null = null;
  for (const level of levels) {
    const { count } = await tx.userLevel.createMany({
      data: [{ userId, levelId: level.id }],
      skipDuplicates: true,
    });
    if (count === 0) continue;
    // Everyone starts at the zero-point level, so it is not an achievement.
    if (level.minimumPoints === 0) continue;
    await recordEvent(tx, userId, "level_reached", { type: "Level", id: level.id });
    highest = level.name;
  }
  return highest;
}

export async function getProgress(actor: Actor) {
  requirePermission(actor, "game:play");
  const [{ campusEnabled }, profile, points, levels, reached, badges] = await Promise.all([
    getSettings(),
    db.studentProfile.findUnique({ where: { userId: actor.id }, select: { stage: { select: { name: true } } } }),
    totalPoints(db, actor.id),
    db.level.findMany({ orderBy: { minimumPoints: "asc" } }),
    db.userLevel.findMany({ where: { userId: actor.id }, select: { levelId: true } }),
    db.badge.findMany({
      // A retired badge still shows for players who have it.
      where: { OR: [{ status: "PUBLISHED" }, { awards: { some: { userId: actor.id } } }] },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        icon: true,
        criteria: true,
        awards: { where: { userId: actor.id }, select: { earnedAt: true } },
      },
    }),
  ]);
  const reachedIds = new Set(reached.map((r) => r.levelId));
  const currentIndex = Math.max(
    0,
    levels.findLastIndex((level) => reachedIds.has(level.id) || level.minimumPoints <= points),
  );
  const current = levels[currentIndex];
  const next = levels[currentIndex + 1];
  const floor = current?.minimumPoints ?? 0;
  return {
    stage: profile?.stage.name ?? null,
    points,
    level: { number: currentIndex + 1, name: current?.name ?? "" },
    next: next
      ? {
          name: next.name,
          pointsToGo: next.minimumPoints - points,
          percent: Math.min(100, Math.max(0, Math.round(((points - floor) / (next.minimumPoints - floor)) * 100))),
        }
      : null,
    badges: badges
      .map(({ awards, criteria, icon, ...badge }) => ({
        ...badge,
        icon: icon as BadgeIconName,
        earned: awards.length > 0,
        possible: campusEnabled || !needsCampus(badgeCriteriaSchema.parse(criteria)),
      }))
      .filter((badge) => badge.earned || badge.possible),
  };
}
export type Progress = Awaited<ReturnType<typeof getProgress>>;

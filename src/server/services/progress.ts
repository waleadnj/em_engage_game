import { db, type Tx } from "@/lib/db";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { badgeCriteriaSchema, meetsCriteria } from "@/server/services/badge-rules";

async function totalPoints(tx: Tx, userId: string): Promise<number> {
  const { _sum } = await tx.pointTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return _sum.amount ?? 0;
}

/** Awards any badges now earned. Safe to run twice: each badge can be held once. */
export async function awardBadges(tx: Tx, userId: string) {
  const [badges, missionsCompleted, attempts] = await Promise.all([
    tx.badge.findMany({ where: { status: "PUBLISHED", awards: { none: { userId } } } }),
    tx.missionCompletion.count({ where: { userId, status: "COMPLETED" } }),
    tx.quizAttempt.findMany({
      where: { userId, completedAt: { not: null } },
      select: { score: true, questionIds: true },
    }),
  ]);
  const bestQuizPercent = Math.max(0, ...attempts.map((a) => ((a.score ?? 0) / a.questionIds.length) * 100));

  const earned: { name: string; description: string }[] = [];
  for (const badge of badges) {
    if (!meetsCriteria(badgeCriteriaSchema.parse(badge.criteria), { missionsCompleted, bestQuizPercent })) continue;
    const { count } = await tx.userBadge.createMany({
      data: [{ userId, badgeId: badge.id }],
      skipDuplicates: true,
    });
    if (count === 0) continue;
    await recordEvent(tx, userId, "badge_earned", { type: "Badge", id: badge.id });
    earned.push({ name: badge.name, description: badge.description });
  }
  return earned;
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
  const [profile, points, levels, reached, badges] = await Promise.all([
    db.studentProfile.findUnique({ where: { userId: actor.id }, select: { stage: { select: { name: true } } } }),
    totalPoints(db, actor.id),
    db.level.findMany({ orderBy: { minimumPoints: "asc" } }),
    db.userLevel.findMany({ where: { userId: actor.id }, select: { levelId: true } }),
    db.badge.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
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
    badges: badges.map(({ awards, ...badge }) => ({ ...badge, earned: awards.length > 0 })),
  };
}
export type Progress = Awaited<ReturnType<typeof getProgress>>;

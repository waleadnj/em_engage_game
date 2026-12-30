import { Prisma } from "@/generated/prisma/client";
import { type Tx } from "@/lib/db";
import { badgeCriteriaSchema, type BadgeCriteria } from "@/lib/badge-rules";
import { recordEvent } from "@/server/events";

const ids = (rows: { userId: string }[]) => rows.map((row) => row.userId);

/** Which players meet a badge's rule now. Give `userId` to ask about just one. */
export async function whoQualifies(tx: Tx, criteria: BadgeCriteria, userId?: string): Promise<string[]> {
  const player = { status: "ACTIVE" as const, role: { in: ["STUDENT" as const, "PARENT" as const] } };
  // Prisma leaves out a filter that is undefined, which is how this asks about everyone.
  // Each query gets its own constant: Prisma's types go astray when the result is given a type up front.
  switch (criteria.type) {
    case "missions_completed": {
      const rows = await tx.missionCompletion.groupBy({
        by: ["userId"],
        where: { userId, status: "COMPLETED", user: player },
        having: { userId: { _count: { gte: criteria.count } } },
      });
      return ids(rows);
    }
    case "trail_completed": {
      const rows = await tx.missionCompletion.findMany({
        where: { userId, missionId: criteria.missionId, status: "COMPLETED", user: player },
        select: { userId: true },
        distinct: ["userId"],
      });
      return ids(rows);
    }
    case "quiz_score": {
      const rows = await tx.$queryRaw<{ userId: string }[]>`
        SELECT DISTINCT a."userId" FROM "QuizAttempt" a JOIN "User" u ON u."id" = a."userId"
        WHERE a."completedAt" IS NOT NULL AND a."score" * 100 >= ${criteria.minPercent} * cardinality(a."questionIds")
          AND u."status" = 'ACTIVE' AND u."role" IN ('STUDENT', 'PARENT')
          ${userId ? Prisma.sql`AND a."userId" = ${userId}` : Prisma.empty}`;
      return ids(rows);
    }
    case "places_found":
    case "clues_solved": {
      const rows = await tx.placeVisit.groupBy({
        by: ["userId"],
        where: { userId, user: player, solvedAt: criteria.type === "clues_solved" ? { not: null } : undefined },
        having: { userId: { _count: { gte: criteria.count } } },
      });
      return ids(rows);
    }
    case "map_explored": {
      const places = await tx.campusPlace.findMany({
        where: { mapId: criteria.mapId, hidden: false, published: { not: Prisma.DbNull } },
        select: { id: true },
      });
      if (places.length === 0) return [];
      const rows = await tx.placeVisit.groupBy({
        by: ["userId"],
        where: { userId, user: player, mapId: criteria.mapId, placeId: { in: places.map((place) => place.id) } },
        having: { userId: { _count: { gte: places.length } } },
      });
      return ids(rows);
    }
  }
}

export type NewBadge = { name: string; description: string };

async function give(tx: Tx, badgeId: string, userId: string): Promise<boolean> {
  const { count } = await tx.userBadge.createMany({ data: [{ userId, badgeId }], skipDuplicates: true });
  if (count === 1) await recordEvent(tx, userId, "badge_earned", { type: "Badge", id: badgeId });
  return count === 1;
}

/** Awards one player any badges they've now earned. Safe to repeat: each badge can be held once. */
export async function awardBadges(tx: Tx, userId: string): Promise<NewBadge[]> {
  const badges = await tx.badge.findMany({ where: { status: "PUBLISHED", awards: { none: { userId } } }, orderBy: { name: "asc" } });
  const earned: NewBadge[] = [];
  for (const { id, name, description, criteria } of badges) {
    const qualifies = (await whoQualifies(tx, badgeCriteriaSchema.parse(criteria), userId)).length > 0;
    if (qualifies && (await give(tx, id, userId))) earned.push({ name, description });
  }
  return earned;
}

/** Gives a badge to everyone who has already earned it, so a new badge doesn't ignore past play. */
export async function awardToAll(tx: Tx, badge: { id: string; criteria: BadgeCriteria }): Promise<number> {
  const held = await tx.userBadge.findMany({ where: { badgeId: badge.id }, select: { userId: true } });
  const already = new Set(held.map((award) => award.userId));
  const userIds = (await whoQualifies(tx, badge.criteria)).filter((id) => !already.has(id));
  if (userIds.length === 0) return 0;
  await tx.userBadge.createMany({ data: userIds.map((userId) => ({ userId, badgeId: badge.id })), skipDuplicates: true });
  await tx.engagementEvent.createMany({
    data: userIds.map((userId) => ({ userId, eventName: "badge_earned", relatedEntityType: "Badge", relatedEntityId: badge.id })),
  });
  return userIds.length;
}

/** Notes every level that players' points reach today, so changing a threshold never moves anyone down. */
export async function keepLevelsReached(tx: Tx) {
  await tx.$executeRaw`
    INSERT INTO "UserLevel" ("id", "userId", "levelId", "reachedAt")
    SELECT gen_random_uuid()::text, p."userId", l."id", now()
    FROM (SELECT "userId", sum("amount") AS total FROM "PointTransaction" GROUP BY "userId") p
    JOIN "Level" l ON l."minimumPoints" <= p.total
    ON CONFLICT DO NOTHING`;
}

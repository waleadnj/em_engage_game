import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { startOfWeek } from "@/lib/week";
import { requirePermission, type Actor } from "@/server/permissions";

const SIZE = 10;

/** This week's top students who chose to appear. For server use: the IDs must not reach players. */
export async function listLeaders() {
  const totals = await db.pointTransaction.groupBy({
    by: ["userId"],
    where: {
      createdAt: { gte: startOfWeek(new Date()) },
      user: { role: "STUDENT", status: "ACTIVE", studentProfile: { leaderboardOptIn: true } },
    },
    _sum: { amount: true },
    having: { amount: { _sum: { gt: 0 } } },
    orderBy: [{ _sum: { amount: "desc" } }, { userId: "asc" }],
    take: SIZE,
  });
  const names = new Map(
    (await db.user.findMany({ where: { id: { in: totals.map((t) => t.userId) } }, select: { id: true, name: true } })).map(
      (user) => [user.id, user.name],
    ),
  );
  const points = totals.map((total) => total._sum.amount ?? 0);
  return totals.map(({ userId }, index) => ({
    userId,
    // Equal points share a place.
    place: points.indexOf(points[index]!) + 1,
    name: names.get(userId) ?? "",
    points: points[index]!,
  }));
}

export async function getLeaderboard(actor: Actor) {
  requirePermission(actor, "game:play");
  if (actor.role !== "STUDENT") throw new AppError("FORBIDDEN", "The leaderboard is for students.");
  const [leaders, profile] = await Promise.all([
    listLeaders(),
    db.studentProfile.findUnique({ where: { userId: actor.id }, select: { leaderboardOptIn: true } }),
  ]);
  return {
    optedIn: profile?.leaderboardOptIn ?? false,
    leaders: leaders.map(({ userId, ...leader }) => ({ ...leader, isYou: userId === actor.id })),
  };
}

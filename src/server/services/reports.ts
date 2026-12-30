import { db } from "@/lib/db";
import { requirePermission, type Actor } from "@/server/permissions";

const DAY = 24 * 60 * 60 * 1000;

/** Totals only. Nothing here identifies a participant. */
export async function getOverview(actor: Actor) {
  requirePermission(actor, "report:aggregate");
  const participants = { role: { in: ["STUDENT" as const, "PARENT" as const] }, status: { not: "DELETED" as const } };
  const activeSince = (days: number) =>
    db.user.count({
      where: { ...participants, events: { some: { occurredAt: { gte: new Date(Date.now() - days * DAY) } } } },
    });
  const [registered, active7, active30, missions] = await Promise.all([
    db.user.count({ where: participants }),
    activeSince(7),
    activeSince(30),
    db.mission.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, title: true, status: true, completions: { select: { status: true } } },
    }),
  ]);
  return {
    registered,
    active7,
    active30,
    missions: missions.map(({ completions, ...mission }) => {
      const completed = completions.filter((completion) => completion.status === "COMPLETED").length;
      return {
        ...mission,
        started: completions.length,
        completed,
        completionRate: completions.length ? Math.round((completed / completions.length) * 100) : null,
      };
    }),
  };
}

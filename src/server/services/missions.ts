import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requirePermission, type Actor } from "@/server/permissions";

/**
 * Finds a mission the actor may play right now. Drafts, expired missions, other audiences and
 * other stages all look the same as a mission that does not exist.
 */
export async function findEligibleMission(tx: Tx, actor: Actor, where: { slug: string } | { id: string }) {
  requirePermission(actor, "game:play");
  const mission = await tx.mission.findFirst({
    where: { ...where, ...(await eligibility(tx, actor)) },
    include: { quiz: true },
  });
  if (!mission) throw new AppError("NOT_FOUND", "This mission isn't available.");
  return mission;
}

async function eligibility(tx: Tx, actor: Actor) {
  const now = new Date();
  const open = {
    status: "PUBLISHED" as const,
    AND: [
      { OR: [{ startAt: null }, { startAt: { lte: now } }] },
      { OR: [{ endAt: null }, { endAt: { gt: now } }] },
    ],
  };
  if (actor.role === "PARENT") return { ...open, audience: "PARENT" as const };
  const profile = await tx.studentProfile.findUnique({ where: { userId: actor.id } });
  return {
    ...open,
    audience: "STUDENT" as const,
    eligibleStages: { has: profile?.journeyStage ?? ("DISCOVER" as const) },
  };
}

export async function listMissions(actor: Actor) {
  requirePermission(actor, "game:play");
  const missions = await db.mission.findMany({
    where: await eligibility(db, actor),
    orderBy: { createdAt: "asc" },
    include: {
      quiz: { select: { questionCount: true } },
      completions: { where: { userId: actor.id }, select: { status: true } },
    },
  });
  return missions.map((mission) => ({
    slug: mission.slug,
    title: mission.title,
    description: mission.description,
    pointValue: mission.pointValue,
    estimatedMinutes: mission.estimatedMinutes,
    questionCount: mission.quiz?.questionCount ?? 0,
    state: mission.completions[0]?.status ?? ("NOT_STARTED" as const),
  }));
}
export type MissionSummary = Awaited<ReturnType<typeof listMissions>>[number];

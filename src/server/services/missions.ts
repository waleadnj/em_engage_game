import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { mostPoints, trailContentSchema, type TrailContent } from "@/lib/trail-content";
import { requirePermission, type Actor } from "@/server/permissions";

export type OpenMission = { id: string; slug: string; versionId: string; content: TrailContent };

/** Every trail the actor may play right now: published, in date, and meant for them. */
async function openMissions(tx: Tx, actor: Actor): Promise<OpenMission[]> {
  requirePermission(actor, "game:play");
  const now = new Date();
  const [missions, profile] = await Promise.all([
    tx.mission.findMany({
      where: {
        status: "PUBLISHED",
        AND: [
          { OR: [{ startAt: null }, { startAt: { lte: now } }] },
          { OR: [{ endAt: null }, { endAt: { gt: now } }] },
        ],
      },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      include: { publishedVersion: true },
    }),
    tx.studentProfile.findUnique({ where: { userId: actor.id }, select: { stageId: true } }),
  ]);
  return missions.flatMap(({ id, slug, publishedVersion }) => {
    if (!publishedVersion) return [];
    const content = trailContentSchema.parse(publishedVersion.content);
    const forActor =
      content.audience === actor.role &&
      (actor.role === "PARENT" || (profile !== null && content.stageIds.includes(profile.stageId)));
    return forActor ? [{ id, slug, versionId: publishedVersion.id, content }] : [];
  });
}

/** Drafts, hidden trails, other audiences and other stages all look the same as one that doesn't exist. */
export async function findEligibleMission(tx: Tx, actor: Actor, where: { slug: string } | { id: string }) {
  const missions = await openMissions(tx, actor);
  const mission = missions.find((m) => ("slug" in where ? m.slug === where.slug : m.id === where.id));
  if (!mission) throw new AppError("NOT_FOUND", "This trail isn't available.");
  return mission;
}

/** The trail to suggest after this one: the next unfinished one in order, starting over from the top if need be. */
export async function nextMission(actor: Actor, slug: string): Promise<{ slug: string; title: string } | null> {
  const missions = await listMissions(actor);
  const here = missions.findIndex((mission) => mission.slug === slug);
  const inOrder = [...missions.slice(here + 1), ...missions.slice(0, Math.max(0, here))];
  const next = inOrder.find((mission) => mission.state !== "COMPLETED");
  return next ? { slug: next.slug, title: next.title } : null;
}

export async function listMissions(actor: Actor) {
  const [missions, completions, earned] = await Promise.all([
    openMissions(db, actor),
    db.missionCompletion.findMany({ where: { userId: actor.id }, select: { missionId: true, status: true } }),
    db.pointTransaction.groupBy({ by: ["missionId"], where: { userId: actor.id }, _sum: { amount: true } }),
  ]);
  const stateOf = new Map(completions.map((completion) => [completion.missionId, completion.status]));
  const pointsFrom = new Map(earned.map(({ missionId, _sum }) => [missionId, _sum.amount ?? 0]));
  return missions.map(({ id, slug, content }) => ({
    slug,
    title: content.title,
    description: content.description,
    finishPoints: content.finishPoints,
    answerPoints: content.answerPoints,
    mostPoints: mostPoints(content),
    pointsEarned: pointsFrom.get(id) ?? 0,
    estimatedMinutes: content.estimatedMinutes,
    stopCount: content.stops.length,
    hasMaterial: content.stops.some((stop) => stop.reading.trim() || stop.videoUrl.trim()),
    state: stateOf.get(id) ?? ("NOT_STARTED" as const),
  }));
}

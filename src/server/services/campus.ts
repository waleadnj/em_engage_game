import { campusMaps } from "@/content/campus-maps";
import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { placeContentSchema, type Place } from "@/lib/place-content";
import { recordEvent, type EventName } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { awardBadges, type NewBadge } from "@/server/services/awards";
import { getSettings } from "@/server/services/settings";

async function requireCampus(actor: Actor) {
  requirePermission(actor, "game:play");
  if (!(await getSettings()).campusEnabled) throw new AppError("NOT_FOUND", "The campus map isn't open right now.");
}

/** Every place players can see, as they see it. */
async function listVisiblePlaces(): Promise<(Place & { mapId: string })[]> {
  const rows = await db.campusPlace.findMany({
    where: { hidden: false, published: { not: Prisma.DbNull } },
    select: { id: true, mapId: true, published: true },
  });
  return rows
    .map(({ id, mapId, published }) => ({ id, mapId, ...placeContentSchema.parse(published) }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

export async function listCampusProgress(actor: Actor) {
  await requireCampus(actor);
  const [all, visits] = await Promise.all([
    listVisiblePlaces(),
    db.placeVisit.findMany({ where: { userId: actor.id }, select: { mapId: true, placeId: true, solvedAt: true } }),
  ]);
  return campusMaps.map((map) => {
    const places: Place[] = all.filter((place) => place.mapId === map.id);
    // Ignores places that are hidden now.
    const known = visits.filter((visit) => visit.mapId === map.id && places.some((place) => place.id === visit.placeId));
    return {
      map,
      places,
      found: known.map((visit) => visit.placeId),
      solved: known.filter((visit) => visit.solvedAt).map((visit) => visit.placeId),
    };
  });
}

/** Starting the map over doesn't count the same find twice in reports. */
async function recordFirst(tx: Tx, userId: string, eventName: EventName, placeId: string) {
  const before = await tx.engagementEvent.count({ where: { userId, eventName, relatedEntityId: placeId } });
  if (before === 0) await recordEvent(tx, userId, eventName, { type: "Place", id: placeId });
}

/** Records that a player found a place, or solved its clue, and returns any badges that earns. Safe to repeat. */
export async function recordPlace(actor: Actor, input: { mapId: string; placeId: string; solved: boolean }): Promise<NewBadge[]> {
  await requireCampus(actor);
  const { mapId, placeId, solved } = input;
  const visible = await listVisiblePlaces();
  if (!visible.some((place) => place.id === placeId && place.mapId === mapId)) throw new AppError("NOT_FOUND", "That place isn't on the map.");
  const key = { userId: actor.id, mapId, placeId };
  return db.$transaction(async (tx) => {
    const { count: found } = await tx.placeVisit.createMany({ data: [key], skipDuplicates: true });
    if (found === 1) await recordFirst(tx, actor.id, "place_found", placeId);
    if (solved) {
      const { count } = await tx.placeVisit.updateMany({ where: { ...key, solvedAt: null }, data: { solvedAt: new Date() } });
      if (count === 1) await recordFirst(tx, actor.id, "place_clue_solved", placeId);
    }
    return awardBadges(tx, actor.id);
  });
}

/** Lets a player explore one map from the beginning. They keep any badges it earned them. */
export async function resetPlaces(actor: Actor, mapId: string) {
  await requireCampus(actor);
  await db.placeVisit.deleteMany({ where: { userId: actor.id, mapId } });
}

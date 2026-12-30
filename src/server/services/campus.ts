import { campusMaps, findMap } from "@/content/campus-maps";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";
import { getSettings } from "@/server/services/settings";

async function requireCampus(actor: Actor) {
  requirePermission(actor, "game:play");
  if (!(await getSettings()).campusEnabled) throw new AppError("NOT_FOUND", "The campus map isn't open right now.");
}

export async function listCampusProgress(actor: Actor) {
  await requireCampus(actor);
  const visits = await db.placeVisit.findMany({ where: { userId: actor.id }, select: { mapId: true, placeId: true, solvedAt: true } });
  return campusMaps.map((map) => {
    // Ignores places that have since been taken off the map.
    const known = visits.filter((visit) => visit.mapId === map.id && map.places.some((place) => place.id === visit.placeId));
    return {
      map,
      found: known.map((visit) => visit.placeId),
      solved: known.filter((visit) => visit.solvedAt).map((visit) => visit.placeId),
    };
  });
}

/** Records that a player found a place, or solved its clue. Safe to repeat. */
export async function recordPlace(actor: Actor, input: { mapId: string; placeId: string; solved: boolean }) {
  await requireCampus(actor);
  const { mapId, placeId, solved } = input;
  if (!findMap(mapId)?.places.some((place) => place.id === placeId)) throw new AppError("NOT_FOUND", "That place isn't on the map.");
  const key = { userId: actor.id, mapId, placeId };
  await db.$transaction(async (tx) => {
    const { count: found } = await tx.placeVisit.createMany({ data: [key], skipDuplicates: true });
    if (found === 1) await recordEvent(tx, actor.id, "place_found", { type: "Place", id: placeId });
    if (!solved) return;
    const { count } = await tx.placeVisit.updateMany({ where: { ...key, solvedAt: null }, data: { solvedAt: new Date() } });
    if (count === 1) await recordEvent(tx, actor.id, "place_clue_solved", { type: "Place", id: placeId });
  });
}

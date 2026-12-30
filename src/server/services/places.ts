import { campusMaps, findMap } from "@/content/campus-maps";
import { Prisma, type CampusPlace } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { findPlaceProblems, placeContentSchema, type PlaceContent } from "@/lib/place-content";
import type { Problem } from "@/lib/trail-content";
import { recordAudit } from "@/server/audit";
import { can, requirePermission, type Actor } from "@/server/permissions";

const missing = () => new AppError("NOT_FOUND", "We couldn't find that place.");
const changed = () =>
  new AppError("INVALID", "Someone else changed this place while you had it open. Copy anything you need, then reload the page.");
const nameOf = (content: PlaceContent) => content.name.trim() || "Unnamed place";
/** The newest text: the draft if there is one. */
const latest = (place: Pick<CampusPlace, "draft" | "published">) => placeContentSchema.parse(place.draft ?? place.published);

const draftStatus = ({ draft, inReview }: Pick<CampusPlace, "draft" | "inReview">) =>
  draft === null ? null : inReview ? ("IN_REVIEW" as const) : ("DRAFT" as const);
const visibility = ({ published, hidden }: Pick<CampusPlace, "published" | "hidden">) =>
  published === null ? ("NEW" as const) : hidden ? ("HIDDEN" as const) : ("LIVE" as const);

export async function listPlaces(actor: Actor) {
  requirePermission(actor, "content:write");
  const places = await db.campusPlace.findMany({ include: { editedBy: { select: { name: true } } } });
  return campusMaps.map((map) => ({
    map,
    places: places
      .filter((place) => place.mapId === map.id)
      .map((place) => ({
        id: place.id,
        name: nameOf(latest(place)),
        visibility: visibility(place),
        draftStatus: draftStatus(place),
        editedBy: place.draft === null ? null : (place.editedBy?.name ?? null),
      }))
      .toSorted((a, b) => a.name.localeCompare(b.name)),
  }));
}

export async function createPlace(actor: Actor, mapId: string): Promise<string> {
  requirePermission(actor, "content:write");
  const map = findMap(mapId);
  if (!map) throw new AppError("NOT_FOUND", "We couldn't find that map.");
  const draft: PlaceContent = { name: "", x: map.start.x, y: map.start.y, about: "", funFact: "", clue: "", photo: null };
  return (await db.campusPlace.create({ data: { mapId, draft, editedById: actor.id } })).id;
}

/** The other places players can see, or soon could, so the editor can show where they are. */
async function neighbors(tx: Tx, { id, mapId }: Pick<CampusPlace, "id" | "mapId">): Promise<PlaceContent[]> {
  const others = await tx.campusPlace.findMany({ where: { mapId, id: { not: id }, hidden: false, published: { not: Prisma.DbNull } } });
  return others.map((other) => placeContentSchema.parse(other.published));
}

export async function getPlace(actor: Actor, id: string) {
  requirePermission(actor, "content:write");
  const place = await db.campusPlace.findUnique({ where: { id } });
  const map = place && findMap(place.mapId);
  if (!place || !map) throw missing();
  return {
    id,
    map,
    visibility: visibility(place),
    draftStatus: draftStatus(place),
    revision: place.revision,
    reviewNote: place.reviewNote,
    content: latest(place),
    others: (await neighbors(db, place)).map(({ name, x, y }) => ({ name, x, y })),
    canPublish: can(actor, "content:publish"),
  };
}
export type PlaceForEditing = Awaited<ReturnType<typeof getPlace>>;

/** Applies a change only if nobody else has made one since `revision`. */
async function change(tx: Tx, id: string, revision: number, data: Prisma.CampusPlaceUncheckedUpdateManyInput) {
  const { count } = await tx.campusPlace.updateMany({ where: { id, revision }, data: { ...data, revision: { increment: 1 } } });
  if (count === 0) throw changed();
  return revision + 1;
}

async function findDraft(tx: Tx, id: string, revision: number) {
  const place = await tx.campusPlace.findFirst({ where: { id, revision, draft: { not: Prisma.DbNull } } });
  if (!place) throw changed();
  return { ...place, content: placeContentSchema.parse(place.draft) };
}

/** Saving takes a place out of review. Returns the new revision. */
export async function savePlaceDraft(actor: Actor, id: string, revision: number, content: PlaceContent): Promise<number> {
  requirePermission(actor, "content:write");
  if (content.photo && (await db.photo.count({ where: { id: content.photo.id } })) === 0) {
    throw new AppError("INVALID", "That photo is no longer here. Add it again.");
  }
  return change(db, id, revision, { draft: content, inReview: false, editedById: actor.id });
}

type Ready = { problems: Problem[] };

export async function submitPlace(actor: Actor, id: string, revision: number): Promise<Ready> {
  requirePermission(actor, "content:write");
  return db.$transaction(async (tx) => {
    const place = await findDraft(tx, id, revision);
    const problems = findPlaceProblems(place.content, findMap(place.mapId)!, await neighbors(tx, place));
    if (problems.length === 0) await change(tx, id, revision, { inReview: true, reviewNote: null });
    return { problems };
  });
}

export async function publishPlace(actor: Actor, id: string, revision: number): Promise<Ready> {
  requirePermission(actor, "content:publish");
  return db.$transaction(async (tx) => {
    // One at a time, so two places can't be published on top of each other.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('publish_place'))`;
    const place = await findDraft(tx, id, revision);
    const problems = findPlaceProblems(place.content, findMap(place.mapId)!, await neighbors(tx, place));
    if (problems.length > 0) return { problems };
    await change(tx, id, revision, {
      published: place.content,
      draft: Prisma.DbNull,
      inReview: false,
      reviewNote: null,
      hidden: false,
    });
    await recordAudit(tx, actor, "place_published", { type: "Place", id }, nameOf(place.content));
    return { problems };
  });
}

export async function sendPlaceBack(actor: Actor, id: string, revision: number, note: string) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const place = await findDraft(tx, id, revision);
    await change(tx, id, revision, { inReview: false, reviewNote: note });
    await recordAudit(tx, actor, "place_sent_back", { type: "Place", id }, nameOf(place.content));
  });
}

/** Deletes unpublished changes. A place that was never published goes with them. */
export async function discardPlaceDraft(actor: Actor, id: string, revision: number) {
  requirePermission(actor, "content:write");
  await db.$transaction(async (tx) => {
    const place = await findDraft(tx, id, revision);
    if (place.published === null) await tx.campusPlace.deleteMany({ where: { id, revision } });
    else await change(tx, id, revision, { draft: Prisma.DbNull, inReview: false, reviewNote: null });
    await recordAudit(tx, actor, "place_draft_discarded", { type: "Place", id }, nameOf(place.content));
  });
}

/** Takes a place off the map, or puts it back. Players keep what they've found. */
export async function setPlaceVisible(actor: Actor, id: string, visible: boolean) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('publish_place'))`;
    const place = await tx.campusPlace.findUnique({ where: { id } });
    if (!place || place.published === null) throw missing();
    const content = placeContentSchema.parse(place.published);
    if (visible) {
      // Something else may have been published in its spot meanwhile.
      const [problem] = findPlaceProblems(content, findMap(place.mapId)!, await neighbors(tx, place));
      if (problem) throw new AppError("INVALID", `${problem.message} Then publish it.`);
    }
    await tx.campusPlace.update({ where: { id }, data: { hidden: !visible, revision: { increment: 1 } } });
    await recordAudit(tx, actor, visible ? "place_shown" : "place_hidden", { type: "Place", id }, nameOf(content));
  });
}

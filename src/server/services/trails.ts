import { db, type Tx } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { findProblems, newTrail, trailContentSchema, type Problem, type TrailContent } from "@/lib/trail-content";
import { recordAudit } from "@/server/audit";
import { can, requirePermission, type Actor } from "@/server/permissions";

const OPEN = { in: ["DRAFT" as const, "IN_REVIEW" as const] };
const titleOf = (content: unknown) => trailContentSchema.parse(content).title.trim() || "Untitled trail";
const missing = () => new AppError("NOT_FOUND", "We couldn't find that trail.");
const changed = () =>
  new AppError("INVALID", "Someone else changed this trail while you had it open. Copy anything you need, then reload the page.");

export async function listTrails(actor: Actor) {
  requirePermission(actor, "content:write");
  const missions = await db.mission.findMany({
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    include: {
      publishedVersion: true,
      versions: { where: { status: OPEN }, include: { editedBy: { select: { name: true } } } },
    },
  });
  return missions.map(({ id, status, publishedVersion, versions: [open] }) => {
    const latest = open ?? publishedVersion;
    const content = trailContentSchema.parse(latest!.content);
    return {
      id,
      title: titleOf(content),
      audience: content.audience,
      stageIds: content.stageIds,
      visibility: status,
      openStatus: (open?.status ?? null) as "DRAFT" | "IN_REVIEW" | null,
      editedBy: open?.editedBy?.name ?? null,
    };
  });
}

export async function createTrail(actor: Actor): Promise<string> {
  requirePermission(actor, "content:write");
  return db.$transaction(async (tx) => {
    const { _max } = await tx.mission.aggregate({ _max: { displayOrder: true } });
    const mission = await tx.mission.create({
      data: {
        slug: `trail-${crypto.randomUUID().slice(0, 8)}`,
        displayOrder: (_max.displayOrder ?? 0) + 1,
        versions: { create: { number: 1, content: newTrail(), editedById: actor.id } },
      },
    });
    return mission.id;
  });
}

export async function getTrail(actor: Actor, missionId: string) {
  requirePermission(actor, "content:write");
  const mission = await db.mission.findUnique({
    where: { id: missionId },
    include: { publishedVersion: true, versions: { where: { status: OPEN } } },
  });
  const open = mission?.versions[0];
  const source = open ?? mission?.publishedVersion;
  if (!mission || !source) throw missing();
  return {
    id: mission.id,
    visibility: mission.status,
    openStatus: (open?.status ?? null) as "DRAFT" | "IN_REVIEW" | null,
    /** 0 means there is no draft yet: the first save makes one from the published version. */
    revision: open?.revision ?? 0,
    reviewNote: open?.reviewNote ?? null,
    content: trailContentSchema.parse(source.content),
    canPublish: can(actor, "content:publish"),
  };
}
export type TrailForEditing = Awaited<ReturnType<typeof getTrail>>;

/** Saves the draft, starting one if needed. Saving takes a trail out of review. Returns the new revision. */
export async function saveDraft(actor: Actor, missionId: string, revision: number, content: TrailContent): Promise<number> {
  requirePermission(actor, "content:write");
  return db.$transaction(async (tx) => {
    if (revision > 0) {
      const { count } = await tx.missionVersion.updateMany({
        where: { missionId, revision, status: OPEN },
        data: { content, status: "DRAFT", editedById: actor.id, revision: { increment: 1 } },
      });
      if (count === 0) throw changed();
      return revision + 1;
    }
    const mission = await tx.mission.findUnique({
      where: { id: missionId },
      include: { versions: { orderBy: { number: "desc" }, take: 1 } },
    });
    if (!mission) throw missing();
    const { count } = await tx.missionVersion.createMany({
      data: [{ missionId, number: (mission.versions[0]?.number ?? 0) + 1, content, editedById: actor.id }],
      skipDuplicates: true,
    });
    // Someone else started a draft first.
    if (count === 0) throw changed();
    return 1;
  });
}

async function findOpen(tx: Tx, missionId: string, revision: number) {
  const version = await tx.missionVersion.findFirst({ where: { missionId, revision, status: OPEN } });
  if (!version) throw changed();
  return { ...version, content: trailContentSchema.parse(version.content) };
}

/** Moves a version on only if nobody saved in the meantime. */
async function advance(tx: Tx, version: { id: string; revision: number }, data: object) {
  const { count } = await tx.missionVersion.updateMany({
    where: { id: version.id, revision: version.revision, status: OPEN },
    data: { ...data, revision: { increment: 1 } },
  });
  if (count === 0) throw changed();
}

export type ReadyResult = { problems: Problem[] };

export async function submitForReview(actor: Actor, missionId: string, revision: number): Promise<ReadyResult> {
  requirePermission(actor, "content:write");
  return db.$transaction(async (tx) => {
    const version = await findOpen(tx, missionId, revision);
    const problems = findProblems(version.content);
    if (problems.length === 0) await advance(tx, version, { status: "IN_REVIEW", reviewNote: null });
    return { problems };
  });
}

export async function sendBack(actor: Actor, missionId: string, revision: number, note: string) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const version = await findOpen(tx, missionId, revision);
    await advance(tx, version, { status: "DRAFT", reviewNote: note });
    await recordAudit(tx, actor, "trail_sent_back", { type: "Mission", id: missionId }, titleOf(version.content));
  });
}

export async function publishTrail(actor: Actor, missionId: string, revision: number): Promise<ReadyResult> {
  requirePermission(actor, "content:publish");
  return db.$transaction(async (tx) => {
    const version = await findOpen(tx, missionId, revision);
    const problems = findProblems(version.content);
    const stages = await tx.stage.count({ where: { id: { in: version.content.stageIds } } });
    if (stages < version.content.stageIds.length) {
      problems.push({ where: "Trail details", message: "One of its stages was deleted. Choose the stages again." });
    }
    if (problems.length > 0) return { problems };

    await tx.missionVersion.updateMany({ where: { missionId, status: "PUBLISHED" }, data: { status: "RETIRED" } });
    await advance(tx, version, { status: "PUBLISHED", publishedAt: new Date(), reviewNote: null });
    await tx.mission.update({
      where: { id: missionId },
      data: { status: "PUBLISHED", publishedVersionId: version.id },
    });
    await recordAudit(
      tx,
      actor,
      "trail_published",
      { type: "Mission", id: missionId },
      `${titleOf(version.content)}, version ${version.number}`,
    );
    return { problems };
  });
}

/** Hides a published trail from players, or shows it again. Points already earned stay. */
export async function setTrailVisible(actor: Actor, missionId: string, visible: boolean) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const mission = await tx.mission.findUnique({ where: { id: missionId }, include: { publishedVersion: true } });
    if (!mission?.publishedVersion) throw missing();
    await tx.mission.update({ where: { id: missionId }, data: { status: visible ? "PUBLISHED" : "ARCHIVED" } });
    await recordAudit(
      tx,
      actor,
      visible ? "trail_shown" : "trail_hidden",
      { type: "Mission", id: missionId },
      titleOf(mission.publishedVersion.content),
    );
  });
}

/** Deletes unpublished changes. A trail that was never published goes with them. */
export async function discardDraft(actor: Actor, missionId: string, revision: number): Promise<{ trailDeleted: boolean }> {
  requirePermission(actor, "content:write");
  return db.$transaction(async (tx) => {
    const version = await findOpen(tx, missionId, revision);
    await tx.missionVersion.delete({ where: { id: version.id } });
    const { count } = await tx.mission.deleteMany({ where: { id: missionId, publishedVersionId: null } });
    await recordAudit(tx, actor, "draft_discarded", { type: "Mission", id: missionId }, titleOf(version.content));
    return { trailDeleted: count === 1 };
  });
}

export async function moveTrail(actor: Actor, missionId: string, direction: "up" | "down") {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const ids = (await tx.mission.findMany({ orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }], select: { id: true } })).map((m) => m.id);
    for (const [index, id] of reorder(ids, missionId, direction).entries()) {
      await tx.mission.update({ where: { id }, data: { displayOrder: index + 1 } });
    }
  });
}

export function reorder(ids: string[], id: string, direction: "up" | "down"): string[] {
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

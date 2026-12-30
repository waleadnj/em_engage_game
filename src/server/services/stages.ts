import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { trailContentSchema } from "@/lib/trail-content";
import { recordAudit } from "@/server/audit";
import { requirePermission, type Actor } from "@/server/permissions";
import { reorder } from "@/server/services/trails";

const inOrder = { orderBy: { displayOrder: "asc" as const } };

export async function listStages(actor: Actor) {
  requirePermission(actor, "content:write");
  const [stages, versions] = await Promise.all([
    db.stage.findMany({ ...inOrder, include: { _count: { select: { students: true } } } }),
    db.missionVersion.findMany({
      where: { status: { in: ["DRAFT", "IN_REVIEW", "PUBLISHED"] } },
      select: { missionId: true, content: true },
    }),
  ]);
  return stages.map(({ _count, ...stage }) => ({
    ...stage,
    studentCount: _count.students,
    trailCount: new Set(
      versions.filter((v) => trailContentSchema.parse(v.content).stageIds.includes(stage.id)).map((v) => v.missionId),
    ).size,
  }));
}
export type StageSummary = Awaited<ReturnType<typeof listStages>>[number];

export async function saveStage(actor: Actor, input: { id?: string | undefined; name: string; description: string }) {
  requirePermission(actor, "content:publish");
  const { id, ...data } = input;
  const taken = await db.stage.findFirst({
    where: { name: { equals: data.name, mode: "insensitive" }, ...(id && { id: { not: id } }) },
  });
  if (taken) throw new AppError("INVALID", "Another stage already has that name.");
  await db.$transaction(async (tx) => {
    if (id) {
      const { count } = await tx.stage.updateMany({ where: { id }, data });
      if (count === 0) throw new AppError("NOT_FOUND", "That stage was deleted. Reload the page.");
      await recordAudit(tx, actor, "stage_updated", { type: "Stage", id }, data.name);
    } else {
      const { _max } = await tx.stage.aggregate({ _max: { displayOrder: true } });
      const stage = await tx.stage.create({ data: { ...data, displayOrder: (_max.displayOrder ?? 0) + 1 } });
      await recordAudit(tx, actor, "stage_created", { type: "Stage", id: stage.id }, data.name);
    }
  });
}

export async function deleteStage(actor: Actor, id: string) {
  requirePermission(actor, "content:publish");
  const stages = await listStages(actor);
  const stage = stages.find((candidate) => candidate.id === id);
  if (!stage) return;
  if (stages.length === 1) throw new AppError("INVALID", "Keep at least one stage. New students start in it.");
  if (stage.studentCount > 0 || stage.trailCount > 0) {
    throw new AppError("INVALID", "This stage is still in use. Move its students and trails to another stage first.");
  }
  await db.$transaction(async (tx) => {
    // The database also refuses if a student joined the stage a moment ago.
    await tx.stage.delete({ where: { id } });
    await recordAudit(tx, actor, "stage_deleted", { type: "Stage", id }, stage.name);
  });
}

export async function moveStage(actor: Actor, id: string, direction: "up" | "down") {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    const ids = (await tx.stage.findMany({ ...inOrder, select: { id: true } })).map((stage) => stage.id);
    for (const [index, stageId] of reorder(ids, id, direction).entries()) {
      await tx.stage.update({ where: { id: stageId }, data: { displayOrder: index + 1 } });
    }
  });
}

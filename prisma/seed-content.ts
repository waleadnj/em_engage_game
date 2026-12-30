import { db } from "@/lib/db";
import { findMap } from "@/content/campus-maps";
import { starterPlaces } from "@/content/starter-places";
import { findPlaceProblems } from "@/lib/place-content";
import { findProblems } from "@/lib/trail-content";
import { badgeCriteriaSchema } from "@/server/services/badge-rules";
import { badges, levels, missions } from "./sample-content";

/** Fills an empty map with the first ten places. Never changes one that is already there. */
export async function addStarterPlaces(publish: boolean) {
  for (const { id, mapId, ...text } of starterPlaces) {
    const content = { ...text, photo: null };
    const problems = findPlaceProblems(content, findMap(mapId)!);
    if (problems.length > 0) throw new Error(`Starter place ${id}: ${JSON.stringify(problems)}`);
    await db.campusPlace.upsert({
      where: { id },
      create: { id, mapId, ...(publish ? { published: content } : { draft: content }) },
      update: {},
    });
  }
}

/** Adds sample content that is missing. Never changes or removes anything already there. */
export async function seedContent() {
  await addStarterPlaces(true);
  for (const level of levels) {
    await db.level.upsert({ where: { name: level.name }, create: level, update: {} });
  }
  for (const badge of badges) {
    const criteria = badgeCriteriaSchema.parse(badge.criteria);
    await db.badge.upsert({
      where: { name: badge.name },
      create: { ...badge, criteria, status: "PUBLISHED" },
      update: {},
    });
  }
  const stageIds = (await db.stage.findMany({ select: { id: true } })).map((stage) => stage.id);
  for (const [index, { slug, content }] of missions.entries()) {
    if (await db.mission.findUnique({ where: { slug } })) continue;
    const complete = { ...content, stageIds: content.audience === "STUDENT" ? stageIds : [] };
    const problems = findProblems(complete);
    if (problems.length > 0) throw new Error(`Sample trail ${slug}: ${JSON.stringify(problems)}`);
    await db.$transaction(async (tx) => {
      const mission = await tx.mission.create({ data: { slug, displayOrder: index + 1 } });
      const version = await tx.missionVersion.create({
        data: { missionId: mission.id, number: 1, status: "PUBLISHED", publishedAt: new Date(), content: complete },
      });
      await tx.mission.update({
        where: { id: mission.id },
        data: { status: "PUBLISHED", publishedVersionId: version.id },
      });
    });
  }
}

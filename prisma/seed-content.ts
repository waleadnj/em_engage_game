import { db } from "@/lib/db";
import { findMap } from "@/content/campus-maps";
import { starterPlaces } from "@/content/starter-places";
import { findPlaceProblems } from "@/lib/place-content";
import { findProblems } from "@/lib/trail-content";
import { badgeCriteriaSchema } from "@/lib/badge-rules";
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

/** Adds the starting levels and badges that are missing. Never changes one that is there. */
export async function addStarterRewards() {
  // Levels must stay a single ladder, so only an empty one is filled.
  if ((await db.level.count()) === 0) await db.level.createMany({ data: levels });
  for (const { criteria, ...badge } of badges) {
    await db.badge.upsert({
      where: { name: badge.name },
      create: { ...badge, criteria: badgeCriteriaSchema.parse(criteria), status: "PUBLISHED" },
      update: {},
    });
  }
}

/** Adds sample content that is missing. Never changes or removes anything already there. */
export async function seedContent() {
  await addStarterPlaces(true);
  await addStarterRewards();
  await addSampleTrails(missions);
}

/** Publishes sample trails that are missing, open to every stage. */
export async function addSampleTrails(trails: typeof missions) {
  const stageIds = (await db.stage.findMany({ select: { id: true } })).map((stage) => stage.id);
  const { _max } = await db.mission.aggregate({ _max: { displayOrder: true } });
  const last = _max.displayOrder ?? 0;
  for (const [index, { slug, content }] of trails.entries()) {
    if (await db.mission.findUnique({ where: { slug } })) continue;
    const complete = { ...content, stageIds: content.audience === "STUDENT" ? stageIds : [] };
    const problems = findProblems(complete);
    if (problems.length > 0) throw new Error(`Sample trail ${slug}: ${JSON.stringify(problems)}`);
    await db.$transaction(async (tx) => {
      const mission = await tx.mission.create({ data: { slug, displayOrder: last + index + 1 } });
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

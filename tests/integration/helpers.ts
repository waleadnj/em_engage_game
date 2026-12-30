import { randomUUID } from "node:crypto";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { trailContentSchema, type TrailContent } from "@/lib/trail-content";
import type { Actor } from "@/server/permissions";
import { seedContent } from "../../prisma/seed-content";

export const STUDENT_MISSION = "college-know-how";
export const PARENT_MISSION = "family-know-how";
const STAGES = ["Discover", "Explore", "Experience", "Belong"];

export async function resetDatabase() {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'Stage')`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((table) => table.name).join(", ")} CASCADE`);
  // Stages come from a migration, so put them back as it left them.
  await db.stage.deleteMany({ where: { name: { notIn: STAGES } } });
  for (const [index, name] of STAGES.entries()) {
    await db.stage.upsert({
      where: { name },
      create: { name, description: name, displayOrder: index + 1 },
      update: { displayOrder: index + 1 },
    });
  }
  await seedContent();
}

export const stageId = async (name: string) => (await db.stage.findUniqueOrThrow({ where: { name } })).id;

export async function publishedContent(slug: string) {
  const { publishedVersion, ...mission } = await db.mission.findUniqueOrThrow({
    where: { slug },
    include: { publishedVersion: true },
  });
  return { mission, version: publishedVersion!, content: trailContentSchema.parse(publishedVersion!.content) };
}

/** Changes a live trail directly, to set up a situation. */
export async function patchPublished(slug: string, patch: Partial<TrailContent>) {
  const { version, content } = await publishedContent(slug);
  await db.missionVersion.update({ where: { id: version.id }, data: { content: { ...content, ...patch } } });
}

export async function createActor(role: Role = "STUDENT"): Promise<Actor> {
  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name: "Test Person",
      email: `${id}@example.test`,
      emailVerified: true,
      role,
      onboardedAt: new Date(),
      ...(role === "STUDENT" && { studentProfile: { create: { academicInterests: [], stageId: await stageId("Discover") } } }),
    },
  });
  return { id, name: "Test Person", role, onboarded: true };
}

export async function optionFor(questionId: string, correct: boolean) {
  for (const { content } of await db.missionVersion.findMany()) {
    const questions = trailContentSchema.parse(content).stops.flatMap((stop) => stop.questions);
    const question = questions.find((candidate) => candidate.id === questionId);
    if (question) return question.options.find((option) => (option.id === question.correctOptionId) === correct)!.id;
  }
  throw new Error("No such question");
}

import { randomUUID } from "node:crypto";
import type { Role } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import type { Actor } from "@/server/permissions";
import { seedContent } from "../../prisma/seed-content";

export const STUDENT_MISSION = "college-know-how";
export const PARENT_MISSION = "family-know-how";

export async function resetDatabase() {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((table) => table.name).join(", ")} CASCADE`);
  await seedContent();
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
      ...(role === "STUDENT" && { studentProfile: { create: { academicInterests: [] } } }),
    },
  });
  return { id, name: "Test Person", role, onboarded: true };
}

export async function optionFor(questionId: string, correct: boolean) {
  return (await db.quizOption.findFirstOrThrow({ where: { questionId, isCorrect: correct } })).id;
}

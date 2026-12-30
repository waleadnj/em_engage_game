import { db } from "@/lib/db";
import { badgeCriteriaSchema } from "@/server/services/badge-rules";
import { badges, levels, missions, questions } from "./sample-content";

/** Adds sample content that is missing. Never changes or removes anything already there. */
export async function seedContent() {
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
  for (const [category, items] of Object.entries(questions)) {
    for (const { text, correct, wrong, explanation } of items) {
      await db.quizQuestion.upsert({
        where: { questionText: text },
        create: {
          category,
          questionText: text,
          explanation,
          status: "PUBLISHED",
          options: {
            create: [
              { optionText: correct, isCorrect: true },
              ...wrong.map((optionText) => ({ optionText, isCorrect: false })),
            ],
          },
        },
        update: {},
      });
    }
  }
  for (const { questionCategories, eligibleStages, ...mission } of missions) {
    await db.mission.upsert({
      where: { slug: mission.slug },
      create: {
        ...mission,
        eligibleStages: [...eligibleStages],
        status: "PUBLISHED",
        quiz: { create: { categories: [...questionCategories], questionCount: 5 } },
      },
      update: {},
    });
  }
}

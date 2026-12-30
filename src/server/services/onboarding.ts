import { db } from "@/lib/db";
import { PRIVACY_NOTICE_VERSION } from "@/lib/validation";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";

export async function completeOnboarding(
  actor: Actor,
  input: { graduationYear?: number | undefined; interests: string[]; leaderboardOptIn: boolean },
) {
  requirePermission(actor, "game:play");
  await db.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: actor.id, onboardedAt: null },
      data: { onboardedAt: new Date() },
    });
    if (count === 0) return;
    await tx.consentRecord.create({
      data: { userId: actor.id, document: "privacy-notice", version: PRIVACY_NOTICE_VERSION },
    });
    if (actor.role === "STUDENT") {
      const firstStage = await tx.stage.findFirstOrThrow({ orderBy: { displayOrder: "asc" } });
      await tx.studentProfile.create({
        data: {
          userId: actor.id,
          graduationYear: input.graduationYear,
          academicInterests: input.interests,
          leaderboardOptIn: input.leaderboardOptIn,
          stageId: firstStage.id,
        },
      });
    }
    await recordEvent(tx, actor.id, "onboarding_completed");
  });
}

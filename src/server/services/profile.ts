import { db } from "@/lib/db";
import { trailContentSchema } from "@/lib/trail-content";
import { recordEvent } from "@/server/events";
import { requirePermission, type Actor } from "@/server/permissions";

export async function getProfile(actor: Actor) {
  requirePermission(actor, "game:play");
  const user = await db.user.findUniqueOrThrow({
    where: { id: actor.id },
    select: { name: true, email: true, studentProfile: true },
  });
  return {
    name: user.name,
    email: user.email,
    isStudent: actor.role === "STUDENT",
    graduationYear: user.studentProfile?.graduationYear ?? null,
    interests: user.studentProfile?.academicInterests ?? [],
    leaderboardOptIn: user.studentProfile?.leaderboardOptIn ?? false,
  };
}
export type Profile = Awaited<ReturnType<typeof getProfile>>;

export async function saveProfile(
  actor: Actor,
  input: { name: string; graduationYear?: number | undefined; interests: string[]; leaderboardOptIn: boolean },
) {
  requirePermission(actor, "game:play");
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { name: input.name } });
    if (actor.role !== "STUDENT") return;
    const before = await tx.studentProfile.findUniqueOrThrow({ where: { userId: actor.id } });
    await tx.studentProfile.update({
      where: { userId: actor.id },
      data: {
        graduationYear: input.graduationYear ?? null,
        academicInterests: input.interests,
        leaderboardOptIn: input.leaderboardOptIn,
      },
    });
    if (before.leaderboardOptIn !== input.leaderboardOptIn) await recordEvent(tx, actor.id, "leaderboard_opt_in_changed");
  });
}

/** The player's own finished trails, newest first. */
export async function getHistory(actor: Actor) {
  requirePermission(actor, "game:play");
  const completions = await db.missionCompletion.findMany({
    where: { userId: actor.id, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    include: {
      mission: {
        include: {
          points: { where: { userId: actor.id }, select: { amount: true } },
          attempts: {
            where: { userId: actor.id, completedAt: { not: null } },
            orderBy: { completedAt: "asc" },
            select: { score: true, questionIds: true, version: { select: { content: true } } },
          },
        },
      },
    },
  });
  return completions.map(({ id, completedAt, mission }) => {
    const runs = mission.attempts.map((attempt) => ({ score: attempt.score ?? 0, total: attempt.questionIds.length }));
    const best = runs.reduce((top, run) => (run.score / run.total > top.score / top.total ? run : top), runs[0]!);
    return {
      id,
      // The trail as it was named when they finished it.
      title: trailContentSchema.parse(mission.attempts[0]!.version.content).title,
      completedAt: completedAt!,
      points: mission.points.reduce((sum, { amount }) => sum + amount, 0),
      runs: runs.length,
      best,
    };
  });
}

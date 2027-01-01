import { notFound } from "next/navigation";
import { cache } from "react";
import { answerQuestion, finishQuiz } from "@/app/actions";
import { QuizGame } from "@/components/quiz-game";
import { AppError } from "@/lib/errors";
import { attemptIdSchema } from "@/lib/validation";
import { nextMission } from "@/server/services/missions";
import { getAttempt } from "@/server/services/quiz";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

type Props = { params: Promise<{ attemptId: string }> };

const findAttempt = cache(async (attemptId: string) => {
  const actor = await requirePlayer();
  const id = attemptIdSchema.safeParse(attemptId);
  if (!id.success) notFound();
  const attempt = await getAttempt(actor, id.data).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return { actor, attempt };
});

export async function generateMetadata({ params }: Props) {
  const { attempt } = await findAttempt((await params).attemptId);
  return { title: `Playing ${attempt.mission.title}` };
}

export default async function PlayPage({ params }: Props) {
  const { actor, attempt } = await findAttempt((await params).attemptId);
  const [{ flightsEnabled, campusEnabled }, next] = await Promise.all([getSettings(), nextMission(actor, attempt.mission.slug)]);
  return (
    <QuizGame
      key={attempt.id}
      attempt={attempt}
      onAnswer={answerQuestion}
      onFinish={finishQuiz}
      flightsEnabled={flightsEnabled}
      next={next}
      hasCampus={campusEnabled}
    />
  );
}

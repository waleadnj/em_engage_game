import { notFound } from "next/navigation";
import { answerQuestion, finishQuiz } from "@/app/actions";
import { QuizGame } from "@/components/quiz-game";
import { AppError } from "@/lib/errors";
import { attemptIdSchema } from "@/lib/validation";
import { nextMission } from "@/server/services/missions";
import { getAttempt } from "@/server/services/quiz";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Play" };

export default async function PlayPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const actor = await requirePlayer();
  const id = attemptIdSchema.safeParse((await params).attemptId);
  if (!id.success) notFound();
  const attempt = await getAttempt(actor, id.data).catch((error: unknown) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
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

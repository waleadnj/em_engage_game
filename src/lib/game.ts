import { parseVideo, type TrailContent, type TrailQuestion, type TrailStop, type Video } from "@/lib/trail-content";

/** What a player's browser receives. Correct answers appear only inside feedback. */
export type Feedback = { chosenOptionId: string; correctOptionId: string; isCorrect: boolean; explanation: string };

export type StopView = {
  id: string;
  name: string;
  reading: string;
  video: Video | null;
  transcript: string;
  question: { id: string; text: string; options: { id: string; text: string }[] };
  /** Present only once the answer is locked. */
  feedback: Feedback | null;
};

export type AttemptView = {
  id: string;
  mission: { slug: string; title: string; pointValue: number };
  /** True when this trail's points were already awarded. */
  practice: boolean;
  finished: boolean;
  stops: StopView[];
};

export type AttemptResult = {
  score: number;
  total: number;
  pointsEarned: number;
  newLevel: string | null;
  newBadges: { name: string; description: string }[];
};

export function findQuestion(content: TrailContent, questionId: string): { stop: TrailStop; question: TrailQuestion } {
  for (const stop of content.stops) {
    const question = stop.questions.find((candidate) => candidate.id === questionId);
    if (question) return { stop, question };
  }
  throw new Error("Question is missing from its version");
}

export function toStopView(
  { stop, question }: { stop: TrailStop; question: TrailQuestion },
  options: { id: string; text: string }[],
  feedback: Feedback | null,
): StopView {
  // Built field by field so that nothing about the right answer can slip through.
  return {
    id: stop.id,
    name: stop.name,
    reading: stop.reading,
    video: stop.videoUrl.trim() ? parseVideo(stop.videoUrl) : null,
    transcript: stop.transcript,
    question: { id: question.id, text: question.text, options: options.map((o) => ({ id: o.id, text: o.text })) },
    feedback,
  };
}

export function toFeedback(question: TrailQuestion, chosenOptionId: string): Feedback {
  return {
    chosenOptionId,
    correctOptionId: question.correctOptionId!,
    isCorrect: chosenOptionId === question.correctOptionId,
    explanation: question.explanation,
  };
}

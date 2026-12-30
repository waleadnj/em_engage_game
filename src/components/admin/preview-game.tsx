"use client";

import { useRef } from "react";
import { QuizGame } from "@/components/quiz-game";
import { findQuestion, toFeedback, toStopView } from "@/lib/game";
import type { TrailContent } from "@/lib/trail-content";

/** The real game screen, answered from the draft itself. Only staff ever load this. */
export function PreviewGame({ content, picks, exit }: { content: TrailContent; picks: number[]; exit: string }) {
  const score = useRef(0);
  return (
    <div className="game overflow-hidden bg-page font-body text-ink">
      <QuizGame
        attempt={{
          id: "preview",
          mission: { slug: "", title: content.title, answerPoints: content.answerPoints },
          replay: false,
          finished: false,
          stops: content.stops.map((stop, index) => {
            const question = stop.questions[picks[index]!]!;
            return toStopView({ stop, question }, question.options, null);
          }),
        }}
        onAnswer={async ({ questionId, optionId }) => {
          const feedback = toFeedback(findQuestion(content, questionId).question, optionId);
          if (feedback.isCorrect) score.current += 1;
          return { ok: true, data: feedback };
        }}
        onFinish={async () => ({
          ok: true,
          data: {
            score: score.current,
            total: content.stops.length,
            points: { finish: content.finishPoints, answers: score.current * content.answerPoints },
            previousBest: null,
            newLevel: null,
            newBadges: [],
          },
        })}
        previewExit={exit}
      />
    </div>
  );
}

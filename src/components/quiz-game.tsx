"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { FormMessage } from "@/components/form-message";
import { StartMissionButton } from "@/components/start-mission-button";
import { StopMaterial } from "@/components/stop-material";
import { TrailMap, type StopState } from "@/components/trail-map";
import type { ActionResult } from "@/server/run-action";
import type { AttemptResult, AttemptView, Feedback } from "@/lib/game";

function currentStreak(answers: (Feedback | null)[]) {
  const given = answers.filter((answer) => answer !== null);
  return given.length - 1 - given.findLastIndex((answer) => !answer.isCorrect);
}

type Props = {
  attempt: AttemptView;
  onAnswer: (input: { attemptId: string; questionId: string; optionId: string }) => Promise<ActionResult<Feedback>>;
  onFinish: (attemptId: string) => Promise<ActionResult<AttemptResult>>;
  /** Set when an editor is trying a trail out. Nothing is saved. */
  previewExit?: string;
};

export function QuizGame({ attempt, onAnswer, onFinish, previewExit }: Props) {
  const [answers, setAnswers] = useState(() => attempt.stops.map((stop) => stop.feedback));
  const [index, setIndex] = useState(() => {
    const next = answers.indexOf(null);
    return next === -1 ? attempt.stops.length - 1 : next;
  });
  const [materialDone, setMaterialDone] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const stop = attempt.stops[index]!;
  const { question } = stop;
  const feedback = answers[index] ?? null;
  const hasMaterial = stop.reading.trim() !== "" || stop.video !== null;
  const showQuestion = !hasMaterial || materialDone || feedback !== null;
  const isLast = index === attempt.stops.length - 1;
  const finished = result !== null || attempt.finished;
  const streak = currentStreak(answers);

  // Move focus with the game so keyboard and screen reader users land on what changed.
  const moment = finished ? "finished" : `${index}:${feedback ? "feedback" : showQuestion ? "question" : "material"}`;
  useEffect(() => {
    if (firstRender.current) firstRender.current = false;
    else focusTarget.current?.focus();
  }, [moment]);

  const stops: StopState[] = answers.map((answer, i) =>
    answer ? (answer.isCorrect ? "correct" : "learned") : i === index ? "current" : "ahead",
  );

  function lockIn() {
    if (!choice) return setMessage("Pick an answer first.");
    setMessage(null);
    startTransition(async () => {
      try {
        const response = await onAnswer({ attemptId: attempt.id, questionId: question.id, optionId: choice });
        if (!response.ok) return setMessage(response.message);
        setAnswers((previous) => previous.map((answer, i) => (i === index ? response.data : answer)));
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  function moveOn() {
    setMessage(null);
    if (!isLast) {
      setChoice(null);
      setMaterialDone(false);
      return setIndex(index + 1);
    }
    startTransition(async () => {
      try {
        const response = await onFinish(attempt.id);
        if (response.ok) setResult(response.data);
        else setMessage(response.message);
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  return (
    <>
      <div className="bg-pine pb-14">
        <div className="mx-auto max-w-3xl px-3 pt-2 sm:px-5">
          <TrailMap stops={stops} names={attempt.stops.map((s) => s.name)} />
        </div>
      </div>
      <div className="mx-auto -mt-10 max-w-2xl px-5 pb-16">
        {finished ? (
          <Results
            headingRef={focusTarget}
            mission={attempt.mission}
            score={result?.score ?? answers.filter((answer) => answer?.isCorrect).length}
            total={attempt.stops.length}
            result={result}
            previewExit={previewExit}
          />
        ) : (
          <section key={stop.id} className="panel animate-rise p-5 sm:p-8" aria-labelledby="stop-heading">
            <p className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-moss">
              <span>
                Stop {index + 1} of {attempt.stops.length}: {stop.name}
                {attempt.practice && ", practice run"}
              </span>
              {streak >= 2 && <span className="rounded-full bg-blaze px-3 py-0.5 text-pine">{streak} in a row</span>}
            </p>
            {hasMaterial && !showQuestion && (
              <>
                <h1 id="stop-heading" ref={focusTarget} tabIndex={-1} className="mt-3 text-2xl sm:text-3xl">
                  {stop.name}
                </h1>
                <StopMaterial stop={stop} />
                <button className="btn mt-7" onClick={() => setMaterialDone(true)}>
                  Go to the question
                </button>
              </>
            )}
            {showQuestion && (
              <>
            <h1 id="stop-heading" ref={feedback ? undefined : focusTarget} tabIndex={-1} className="mt-3 text-2xl sm:text-3xl">
              {question.text}
            </h1>
            {hasMaterial && (
              <details className="mt-4">
                <summary className="link w-fit cursor-pointer">{stop.video ? "Watch or read it again" : "Read it again"}</summary>
                <StopMaterial stop={stop} />
              </details>
            )}

            <form
              className="mt-6 grid gap-5"
              onSubmit={(event) => {
                event.preventDefault();
                if (feedback) moveOn();
                else lockIn();
              }}
            >
              <fieldset disabled={feedback !== null || pending} className="grid gap-3">
                <legend className="sr-only">{question.text}</legend>
                {question.options.map((option) => (
                  <Choice
                    key={option.id}
                    option={option}
                    checked={(feedback?.chosenOptionId ?? choice) === option.id}
                    feedback={feedback}
                    onSelect={() => setChoice(option.id)}
                  />
                ))}
              </fieldset>

              {feedback && (
                <div className="animate-rise border-t border-line pt-5">
                  <h2 ref={focusTarget} tabIndex={-1} className={feedback.isCorrect ? "text-leaf" : "text-clay"}>
                    {feedback.isCorrect ? "That's right!" : "Not quite. Now you know."}
                  </h2>
                  <p className="mt-1.5 leading-relaxed">{feedback.explanation}</p>
                </div>
              )}

              <FormMessage message={message} />
              <button className="btn sm:justify-self-start" disabled={pending}>
                {feedback ? (isLast ? "See your results" : "Next stop") : "Lock in answer"}
              </button>
            </form>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function Choice({
  option,
  checked,
  feedback,
  onSelect,
}: {
  option: { id: string; text: string };
  checked: boolean;
  feedback: Feedback | null;
  onSelect: () => void;
}) {
  const isAnswer = feedback?.correctOptionId === option.id;
  const missed = feedback !== null && checked && !isAnswer;
  const tone = isAnswer ? "border-leaf! bg-sage!" : missed ? "border-clay! bg-paper!" : "";
  return (
    <label className={`choice ${tone} ${feedback ? "cursor-default" : ""}`}>
      <input type="radio" name="answer" value={option.id} checked={checked} onChange={onSelect} />
      <span className="flex-1 leading-snug">{option.text}</span>
      {isAnswer && <span className="text-sm font-bold text-leaf">Correct answer</span>}
      {missed && <span className="text-sm font-bold text-clay">Your answer</span>}
    </label>
  );
}

function headline(score: number, total: number) {
  if (score === total) return "Perfect trail!";
  if (score >= total * 0.8) return "Great run!";
  if (score >= total * 0.4) return "Trail complete!";
  return "You made it to the end!";
}

function Results({
  headingRef,
  mission,
  score,
  total,
  result,
  previewExit,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  mission: AttemptView["mission"];
  score: number;
  total: number;
  /** Null when returning to a game that finished earlier. */
  result: AttemptResult | null;
  previewExit: string | undefined;
}) {
  return (
    <section className="panel animate-rise p-6 text-center sm:p-10">
      <h1 ref={headingRef} tabIndex={-1}>
        {headline(score, total)}
      </h1>
      <p className="mt-2 text-lg text-moss">
        You got {score} of {total} right.
      </p>

      {result && result.pointsEarned > 0 && (
        <p className="mx-auto mt-6 w-fit animate-stamp rounded-2xl bg-pine px-7 py-4 font-display text-3xl font-extrabold text-blaze">
          +{result.pointsEarned} points
        </p>
      )}
      {result && result.pointsEarned === 0 && !previewExit && (
        <p className="mt-4">This was a practice run, so your points stay the same.</p>
      )}
      {result && (result.newLevel || result.newBadges.length > 0) && (
        <ul className="mt-6 grid gap-3 text-left">
          {result.newLevel && (
            <li className="rounded-xl bg-sage px-5 py-4">
              <strong className="font-display text-lg">Level up: {result.newLevel}</strong>
            </li>
          )}
          {result.newBadges.map((badge) => (
            <li key={badge.name} className="rounded-xl bg-sage px-5 py-4">
              <strong className="font-display text-lg">New badge: {badge.name}</strong>
              <span className="block text-moss">{badge.description}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-wrap items-start justify-center gap-3">
        {previewExit ? (
          <Link href={previewExit} className="btn">
            Back to editing
          </Link>
        ) : (
          <>
            <Link href="/dashboard" className="btn">
              Back to your quest
            </Link>
            <StartMissionButton slug={mission.slug} label="Play again for practice" quiet />
          </>
        )}
      </div>
    </section>
  );
}

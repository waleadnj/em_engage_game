"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { recordCatch } from "@/components/flight/best-catch";
import { FlightGame } from "@/components/flight/flight-game";
import { FormMessage } from "@/components/form-message";
import { StartMissionButton } from "@/components/start-mission-button";
import { useReady } from "@/components/use-ready";
import { StopMaterial } from "@/components/stop-material";
import type { StopState } from "@/components/scene/draw-scene";
import { GameScene } from "@/components/scene/game-scene";
import { settingIsOn } from "@/components/scene/use-setting";
import { useSound } from "@/components/scene/use-sound";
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
  /** The site-wide switch. Players can also turn flights off for themselves. */
  flightsEnabled?: boolean;
  /** The trail to suggest afterward, or null when every one is finished. */
  next?: { slug: string; title: string } | null;
  hasCampus?: boolean;
  /** Set when an editor is trying a trail out. Nothing is saved. */
  previewExit?: string;
};

type Catch = { caught: number; total: number };
type Flight = { to: number; seed: number };

/** Flights are skipped for anyone who has turned them off, or has asked for less motion. */
const wantsFlights = () =>
  !settingIsOn("flights-off") &&
  !settingIsOn("motion-paused") &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function QuizGame({ attempt, onAnswer, onFinish, flightsEnabled = false, next = null, hasCampus = false, previewExit }: Props) {
  const [answers, setAnswers] = useState(() => attempt.stops.map((stop) => stop.feedback));
  const [index, setIndex] = useState(() => {
    const next = answers.indexOf(null);
    return next === -1 ? attempt.stops.length - 1 : next;
  });
  const [materialDone, setMaterialDone] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [flown, setFlown] = useState(0);
  const [catches, setCatches] = useState<Catch[]>([]);
  const [lastCatch, setLastCatch] = useState<Catch | null>(null);
  const [best, setBest] = useState<{ best: number; isNew: boolean } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const sound = useSound();
  const ready = useReady();

  const stop = attempt.stops[index]!;
  const { question } = stop;
  const feedback = answers[index] ?? null;
  const hasMaterial = stop.reading.trim() !== "" || stop.video !== null;
  const showQuestion = !hasMaterial || materialDone || feedback !== null;
  const isLast = index === attempt.stops.length - 1;
  const finished = result !== null || attempt.finished;
  const streak = currentStreak(answers);
  const totalCaught = catches.reduce((sum, { caught }) => sum + caught, 0);

  // Move focus with the game so keyboard and screen reader users land on what changed.
  const moment = finished ? "finished" : flight ? "flight" : `${index}:${feedback ? "feedback" : showQuestion ? "question" : "material"}`;
  useEffect(() => {
    if (firstRender.current) firstRender.current = false;
    else if (moment.endsWith("feedback")) focusTarget.current?.focus();
    else {
      // Show the scene from the top so the flight to the next nest isn't missed.
      focusTarget.current?.focus({ preventScroll: true });
      sceneRef.current?.scrollIntoView();
    }
  }, [moment]);

  const stops: StopState[] = answers.map((answer, i) =>
    answer ? (answer.isCorrect ? "correct" : "learned") : i === index ? "current" : "ahead",
  );

  function lockIn(form: HTMLFormElement) {
    // The page holds the choice, not React, so an answer tapped before the scripts loaded still counts.
    const optionId = new FormData(form).get("answer");
    if (typeof optionId !== "string") return setMessage("Pick an answer first.");
    setMessage(null);
    startTransition(async () => {
      try {
        const response = await onAnswer({ attemptId: attempt.id, questionId: question.id, optionId });
        if (!response.ok) return setMessage(response.message);
        sound.play(response.data.isCorrect ? "correct" : "wrong");
        setAnswers((previous) => previous.map((answer, i) => (i === index ? response.data : answer)));
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  function arrive(at: number, caught: Catch | null) {
    setFlight(null);
    setLastCatch(caught);
    if (caught) setCatches((previous) => [...previous, caught]);
    setMaterialDone(false);
    setIndex(at);
  }

  function moveOn() {
    setMessage(null);
    if (!isLast) {
      sound.play("select");
      if (!flightsEnabled || !wantsFlights()) return arrive(index + 1, null);
      return setFlight({ to: index + 1, seed: Math.floor(Math.random() * 2 ** 32) });
    }
    startTransition(async () => {
      try {
        const response = await onFinish(attempt.id);
        if (!response.ok) return setMessage(response.message);
        sound.play("clear");
        if (catches.length > 0) setBest(recordCatch(attempt.mission.slug, totalCaught));
        setResult(response.data);
      } catch {
        setMessage("We couldn't reach the server. Check your connection and try again.");
      }
    });
  }

  if (flight) {
    return (
      <div ref={sceneRef}>
        <FlightGame
          key={flight.to}
          leg={flight.to}
          seed={flight.seed}
          destination={attempt.stops[flight.to]!.name}
          explain={flown === 0}
          headingRef={focusTarget}
          onLand={(caught) => {
            setFlown(flown + 1);
            arrive(flight.to, caught);
          }}
          onSkip={() => {
            setFlown(flown + 1);
            arrive(flight.to, null);
          }}
        />
      </div>
    );
  }

  return (
    <>
      <div ref={sceneRef} className="relative">
        <GameScene stops={stops} className="h-44 sm:h-72" />
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-5xl items-start justify-between gap-4 px-4 pt-2 sm:px-5 sm:pt-3">
          <p className="outlined font-game text-lg leading-none text-white sm:text-xl">
            <span className="text-sun">Right</span> {answers.filter((answer) => answer?.isCorrect).length}/{answers.length}
          </p>
          <button
            type="button"
            aria-pressed={sound.on}
            onClick={sound.toggle}
            className="outlined -mt-2 min-h-11 cursor-pointer px-2 font-game text-lg leading-none text-white hover:text-sun sm:text-xl"
          >
            Sound <span aria-hidden="true">{sound.on ? "on" : "off"}</span>
          </button>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 sm:pt-8">
        {finished ? (
          <Results
            headingRef={focusTarget}
            mission={attempt.mission}
            score={result?.score ?? answers.filter((answer) => answer?.isCorrect).length}
            total={attempt.stops.length}
            result={result}
            next={next}
            hasCampus={hasCampus}
            previewExit={previewExit}
            fish={catches.length > 0 ? { caught: totalCaught, best } : null}
          />
        ) : (
          <section key={stop.id} className="panel animate-window p-5 sm:p-7" aria-labelledby="stop-heading">
            <p className="flex flex-wrap items-center justify-between gap-2 font-game text-lg leading-none text-sky">
              <span>
                Stop {index + 1} of {attempt.stops.length}: {stop.name}
                {attempt.replay && ", replay"}
              </span>
              {streak >= 2 && <span className="rounded-full bg-sun px-3 py-1.5 text-black">{streak} in a row</span>}
            </p>
            {lastCatch && !feedback && (
              <p className="mt-3 font-game text-lg leading-none text-good">
                {lastCatch.caught === 0 ? "No fish this time" : `You caught ${lastCatch.caught} of ${lastCatch.total} fish`}
              </p>
            )}
            {hasMaterial && !showQuestion && (
              <>
                <h1 id="stop-heading" ref={focusTarget} tabIndex={-1} className="mt-4 text-2xl sm:text-3xl">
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
            <h1 id="stop-heading" ref={feedback ? undefined : focusTarget} tabIndex={-1} className="mt-4 text-2xl sm:text-3xl">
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
                else lockIn(event.currentTarget);
              }}
            >
              <fieldset disabled={feedback !== null || pending} className="grid gap-3">
                <legend className="sr-only">{question.text}</legend>
                {question.options.map((option) => (
                  <Choice
                    key={`${option.id}:${feedback ? "locked" : "open"}`}
                    option={option}
                    feedback={feedback}
                  />
                ))}
              </fieldset>

              {feedback && (
                <div className="border-t border-line pt-5">
                  <h2 ref={focusTarget} tabIndex={-1} className={feedback.isCorrect ? "text-good" : "text-bad"}>
                    {feedback.isCorrect ? "That's right!" : "Not quite. Now you know."}
                  </h2>
                  <p className="mt-2 text-lg leading-relaxed">{feedback.explanation}</p>
                </div>
              )}

              <FormMessage message={message} />
              <button className="btn sm:justify-self-start" disabled={pending || !ready}>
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
  feedback,
}: {
  option: { id: string; text: string };
  feedback: Feedback | null;
}) {
  const chosen = feedback?.chosenOptionId === option.id;
  const isAnswer = feedback?.correctOptionId === option.id;
  const missed = chosen && !isAnswer;
  const tone = isAnswer ? "is-right" : missed ? "is-missed" : "";
  return (
    <label className={`choice ${tone} ${feedback ? "cursor-default" : ""}`}>
      <input type="radio" name="answer" value={option.id} defaultChecked={chosen} />
      <span className="flex-1 leading-snug">
        {option.text}
        {isAnswer && <span className="mt-1.5 block font-game text-base leading-none text-good">Correct answer</span>}
        {missed && <span className="mt-1.5 block font-game text-base leading-none text-bad">Your answer</span>}
      </span>
    </label>
  );
}

function headline(score: number, total: number) {
  if (score === total) return "Perfect trail!";
  if (score >= total * 0.8) return "Great run!";
  if (score >= total * 0.4) return "Trail complete!";
  return "You made it to the end!";
}

function Points({ result, each, preview }: { result: AttemptResult; each: number; preview: boolean }) {
  const { score, total, points, previousBest } = result;
  const earned = points.finish + points.answers;
  if (earned === 0 && !preview) {
    return (
      <p className="mt-4 text-lg">
        {previousBest === total
          ? "You've already earned every point here."
          : `No new points this time. Beat your best of ${previousBest ?? score} to earn more.`}
      </p>
    );
  }
  return (
    <div className="mt-6">
      <p className="animate-stamp font-game text-4xl leading-none text-white">+{earned} points</p>
      <dl className="mx-auto mt-4 grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1 text-left text-lg">
        {points.finish > 0 && (
          <>
            <dt>Finishing the trail</dt>
            <dd className="text-right font-semibold">{points.finish}</dd>
          </>
        )}
        {(points.answers > 0 || (points.finish > 0 && each > 0)) && (
          <>
            <dt>{points.finish > 0 ? `Correct answers (${score} at ${each} each)` : "Beating your best score"}</dt>
            <dd className="text-right font-semibold">{points.answers}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

function Results({
  headingRef,
  mission,
  score,
  total,
  result,
  next,
  hasCampus,
  previewExit,
  fish,
}: {
  headingRef: React.Ref<HTMLHeadingElement>;
  mission: AttemptView["mission"];
  score: number;
  total: number;
  /** Null when returning to a game that finished earlier. */
  result: AttemptResult | null;
  next: { slug: string; title: string } | null;
  hasCampus: boolean;
  previewExit: string | undefined;
  fish: { caught: number; best: { best: number; isNew: boolean } | null } | null;
}) {
  return (
    <section className="panel animate-window p-6 text-center sm:p-9">
      <h1 ref={headingRef} tabIndex={-1} className="text-4xl text-sun sm:text-5xl">
        {headline(score, total)}
      </h1>
      <p className="mt-3 text-xl">
        You got {score} of {total} right.
      </p>

      {fish && (
        <p className="mt-2 text-xl">
          You caught {fish.caught} fish.{" "}
          {fish.best && (fish.best.isNew ? "That's your best catch yet!" : `Your best is ${fish.best.best}.`)}
        </p>
      )}

      {result && <Points result={result} each={mission.answerPoints} preview={previewExit !== undefined} />}
      {result && (result.newLevel || result.newBadges.length > 0) && (
        <ul className="mt-6 grid gap-3 text-left">
          {result.newLevel && (
            <li className="rounded-lg bg-tint px-5 py-4">
              <strong className="font-game text-lg leading-none text-sun">Level up: {result.newLevel}</strong>
            </li>
          )}
          {result.newBadges.map((badge) => (
            <li key={badge.name} className="rounded-lg bg-tint px-5 py-4">
              <strong className="font-game text-lg leading-none text-sun">New badge: {badge.name}</strong>
              <span className="mt-1 block">{badge.description}</span>
            </li>
          ))}
        </ul>
      )}

      {previewExit ? (
        <Link href={previewExit} className="btn mt-8">
          Back to editing
        </Link>
      ) : (
        <>
          {next ? (
            <Link href={`/missions/${next.slug}`} className="btn mt-8 w-full text-balance">
              Next trail: {next.title}
            </Link>
          ) : (
            <div className="mt-8">
              <p className="text-lg">You&apos;ve finished every trail that&apos;s open to you. New ones will show up under Trails.</p>
              {hasCampus && (
                <Link href="/campus" className="btn mt-4 w-full">
                  Explore campus
                </Link>
              )}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-start justify-center gap-3">
            <Link href="/dashboard" className="btn-quiet">
              See all trails
            </Link>
            <StartMissionButton slug={mission.slug} label="Play again" quiet />
          </div>
        </>
      )}
    </section>
  );
}

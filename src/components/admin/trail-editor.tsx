"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { discard, publish, returnTrail, saveTrailDraft, submitTrail } from "@/app/admin/actions";
import { ProblemList } from "@/components/admin/problem-list";
import { FormMessage } from "@/components/form-message";
import {
  LIMITS,
  mostPoints,
  newQuestion,
  newStop,
  parseVideo,
  type Problem,
  type TrailContent,
  type TrailQuestion,
  type TrailStop,
} from "@/lib/trail-content";
import type { ActionResult } from "@/server/run-action";
import type { TrailForEditing } from "@/server/services/trails";

type Stage = { id: string; name: string };

const replaceAt = <T,>(items: T[], index: number, item: T) => items.map((old, i) => (i === index ? item : old));
const without = <T,>(items: T[], index: number) => items.filter((_, i) => i !== index);
function swap<T>(items: T[], a: number, b: number) {
  const next = [...items];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next;
}

export function TrailEditor({ trail, stages }: { trail: TrailForEditing; stages: Stage[] }) {
  const router = useRouter();
  const [content, setContent] = useState(trail.content);
  const [revision, setRevision] = useState(trail.revision);
  const [openStatus, setOpenStatus] = useState(trail.openStatus);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [note, setNote] = useState("");
  const problemsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (problems.length > 0) problemsRef.current?.focus();
  }, [problems]);

  function change(patch: Partial<TrailContent>) {
    setContent((previous) => ({ ...previous, ...patch }));
    setDirty(true);
    setStatus("");
  }
  const changeStop = (index: number, patch: Partial<TrailStop>) =>
    change({ stops: replaceAt(content.stops, index, { ...content.stops[index]!, ...patch }) });

  /** Runs one server call at a time and shows whatever goes wrong. Returns null on failure. */
  async function call<T>(request: Promise<ActionResult<T>>): Promise<{ data: T } | null> {
    const result = await request.catch(() => ({
      ok: false as const,
      message: "We couldn't reach the server. Your changes are still on this page. Try again.",
    }));
    if (result.ok) return { data: result.data };
    setMessage(result.message);
    return null;
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setProblems([]);
    setStatus("");
    await work();
    setBusy(false);
  }

  /** Saves if needed and returns the revision to act on. */
  async function save(force = false): Promise<number | null> {
    if (!dirty && !force && revision > 0) return revision;
    const saved = await call(saveTrailDraft({ id: trail.id, revision, content }));
    if (!saved) return null;
    setRevision(saved.data);
    setOpenStatus("DRAFT");
    setDirty(false);
    return saved.data;
  }

  const finish = (action: typeof publish, done: string) =>
    run(async () => {
      const current = await save();
      if (current === null) return;
      const result = await call(action({ id: trail.id, revision: current }));
      if (!result) return;
      if (result.data.problems.length > 0) return setProblems(result.data.problems);
      router.push(`/admin/trails?done=${done}`);
    });

  return (
    <div className="pb-28">
      <h1>{content.title.trim() || "Untitled trail"}</h1>
      <p className="mt-2 text-muted">
        {trail.visibility === "PUBLISHED" && "Live. Your changes stay private until they're published."}
        {trail.visibility === "ARCHIVED" && "Hidden from players. Publishing makes it live again."}
        {trail.visibility === "DRAFT" && "Not published yet. Only staff can see it."}
        {openStatus === "IN_REVIEW" && " Waiting for review. Saving a change takes it out of review."}
      </p>
      {trail.reviewNote && openStatus === "DRAFT" && (
        <p className="mt-4 rounded-lg border-2 border-sun bg-surface px-4 py-3">
          <strong>Sent back with a note:</strong> {trail.reviewNote}
        </p>
      )}

      <fieldset disabled={busy} className="mt-8 grid gap-8">
        <Section title="Trail details">
          <Text label="Title" value={content.title} max={LIMITS.title} onChange={(title) => change({ title })} />
          <Text
            label="Description"
            hint="One or two sentences shown before someone starts."
            value={content.description}
            max={LIMITS.description}
            rows={2}
            onChange={(description) => change({ description })}
          />
          <fieldset>
            <legend className="font-semibold">Who is it for?</legend>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
              {(["STUDENT", "PARENT"] as const).map((audience) => (
                <Check
                  key={audience}
                  type="radio"
                  name="audience"
                  label={audience === "STUDENT" ? "Students" : "Parents and guardians"}
                  checked={content.audience === audience}
                  onChange={() => change({ audience, stageIds: audience === "PARENT" ? [] : content.stageIds })}
                />
              ))}
            </div>
          </fieldset>
          {content.audience === "STUDENT" && (
            <fieldset>
              <legend className="font-semibold">Which enrollment stages see it?</legend>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {stages.map((stage) => (
                  <Check
                    key={stage.id}
                    type="checkbox"
                    label={stage.name}
                    checked={content.stageIds.includes(stage.id)}
                    onChange={(checked) => {
                      // Rebuilding from the current list also drops stages that no longer exist.
                      const chosen = new Set(content.stageIds);
                      if (checked) chosen.add(stage.id);
                      else chosen.delete(stage.id);
                      change({ stageIds: stages.filter((s) => chosen.has(s.id)).map((s) => s.id) });
                    }}
                  />
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid items-end gap-5 sm:grid-cols-3">
            <Whole
              label="Points for finishing"
              hint={`${LIMITS.minFinishPoints} to ${LIMITS.maxFinishPoints}, earned once.`}
              value={content.finishPoints}
              max={LIMITS.maxFinishPoints}
              onChange={(finishPoints) => change({ finishPoints })}
            />
            <Whole
              label="Points per correct answer"
              hint={`Up to ${LIMITS.maxAnswerPoints}, or blank for none.`}
              value={content.answerPoints}
              max={LIMITS.maxAnswerPoints}
              onChange={(answerPoints) => change({ answerPoints })}
            />
            <Whole
              label="About how many minutes?"
              hint="Include reading and watching."
              value={content.estimatedMinutes}
              max={120}
              onChange={(estimatedMinutes) => change({ estimatedMinutes })}
            />
          </div>
          <p>
            A perfect run earns <strong>{mostPoints(content)} points</strong>. Replays earn points only for beating the
            player&apos;s best score.
          </p>
        </Section>

        {content.stops.map((stop, index) => (
          <Section
            key={stop.id}
            title={`Stop ${index + 1}${stop.name.trim() ? `: ${stop.name.trim()}` : ""}`}
            controls={
              <>
                <Small label={`Move stop ${index + 1} up`} disabled={index === 0} onClick={() => change({ stops: swap(content.stops, index, index - 1) })}>
                  Up
                </Small>
                <Small
                  label={`Move stop ${index + 1} down`}
                  disabled={index === content.stops.length - 1}
                  onClick={() => change({ stops: swap(content.stops, index, index + 1) })}
                >
                  Down
                </Small>
                <Small
                  label={`Delete stop ${index + 1}`}
                  onClick={() => {
                    if (window.confirm(`Delete stop ${index + 1} and its questions?`)) change({ stops: without(content.stops, index) });
                  }}
                >
                  Delete
                </Small>
              </>
            }
          >
            <StopFields stop={stop} onChange={(patch) => changeStop(index, patch)} />
          </Section>
        ))}
        {content.stops.length < LIMITS.maxStops && (
          <button type="button" className="btn-quiet justify-self-start" onClick={() => change({ stops: [...content.stops, newStop()] })}>
            Add a stop
          </button>
        )}

        {trail.canPublish && openStatus === "IN_REVIEW" && !dirty && (
          <Section title="Send back to the writer">
            <Text label="What needs to change?" value={note} max={500} rows={3} onChange={setNote} />
            <button
              type="button"
              className="btn-quiet justify-self-start"
              onClick={() =>
                run(async () => {
                  if (await call(returnTrail({ id: trail.id, revision, note }))) router.push("/admin/trails?done=returned");
                })
              }
            >
              Send back
            </button>
          </Section>
        )}
      </fieldset>

      <div ref={problemsRef} tabIndex={-1}>
        {problems.length > 0 && <ProblemList problems={problems} />}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface px-5 py-3">
        <div className="mx-auto grid max-w-5xl gap-2">
          <FormMessage message={message} />
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              className="btn-quiet"
              disabled={busy || (!dirty && revision > 0)}
              onClick={() =>
                run(async () => {
                  if ((await save(true)) !== null) setStatus("Draft saved.");
                })
              }
            >
              Save draft
            </button>
            <button
              type="button"
              className="btn-quiet"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (dirty && (await save()) === null) return;
                  router.push(`/admin/trails/${trail.id}/preview`);
                })
              }
            >
              Preview
            </button>
            {trail.canPublish ? (
              <button type="button" className="btn" disabled={busy} onClick={() => finish(publish, "published")}>
                Publish
              </button>
            ) : (
              <button type="button" className="btn" disabled={busy || (openStatus === "IN_REVIEW" && !dirty)} onClick={() => finish(submitTrail, "submitted")}>
                Send for review
              </button>
            )}
            {revision > 0 && (
              <button
                type="button"
                className="min-h-11 cursor-pointer px-2 font-semibold text-bad underline underline-offset-4"
                disabled={busy}
                onClick={() => {
                  const question =
                    trail.visibility === "DRAFT"
                      ? "Delete this trail? It was never published, so this can't be undone."
                      : "Discard all unpublished changes? The published version stays as it is.";
                  if (!window.confirm(question)) return;
                  void run(async () => {
                    if (!(await call(discard({ id: trail.id, revision })))) return;
                    setDirty(false);
                    router.push("/admin/trails?done=discarded");
                  });
                }}
              >
                {trail.visibility === "DRAFT" ? "Delete trail" : "Discard changes"}
              </button>
            )}
            <p role="status" className="text-sm font-semibold text-muted">
              {status || (dirty ? "Unsaved changes" : "")}
            </p>
            {!dirty && (
              <Link href="/admin/trails" className="link ml-auto">
                All trails
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StopFields({ stop, onChange }: { stop: TrailStop; onChange: (patch: Partial<TrailStop>) => void }) {
  const videoProblem = stop.videoUrl.trim() !== "" && !parseVideo(stop.videoUrl);
  const changeQuestion = (index: number, patch: Partial<TrailQuestion>) =>
    onChange({ questions: replaceAt(stop.questions, index, { ...stop.questions[index]!, ...patch }) });
  return (
    <>
      <Text label="Stop name" hint="Shown on the map, such as Library." value={stop.name} max={LIMITS.stopName} onChange={(name) => onChange({ name })} />
      <Text
        label="Reading (optional)"
        hint={'Shown before the question. Leave a blank line between paragraphs. Start lines with "- " for a list.'}
        value={stop.reading}
        max={LIMITS.reading}
        rows={5}
        onChange={(reading) => onChange({ reading })}
      />
      <Text
        label="Video link (optional)"
        hint="A YouTube or Vimeo link. Check that it has captions."
        value={stop.videoUrl}
        max={300}
        onChange={(videoUrl) => onChange({ videoUrl })}
      />
      {videoProblem && <p className="font-medium text-bad">That doesn&apos;t look like an https link to a YouTube or Vimeo video.</p>}
      {(stop.videoUrl.trim() || stop.transcript) && (
        <Text
          label="Video transcript"
          hint="Needed for people who can't hear or play the video."
          value={stop.transcript}
          max={LIMITS.transcript}
          rows={5}
          onChange={(transcript) => onChange({ transcript })}
        />
      )}
      {stop.questions.map((question, index) => (
        <fieldset key={question.id} className="grid gap-4 border-t border-line pt-5">
          <legend className="sr-only">Question {index + 1}</legend>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-bold">{stop.questions.length > 1 ? `Question ${index + 1}` : "Question"}</h3>
            {stop.questions.length > 1 && (
              <Small label={`Delete question ${index + 1}`} onClick={() => onChange({ questions: without(stop.questions, index) })}>
                Delete
              </Small>
            )}
          </div>
          <QuestionFields question={question} onChange={(patch) => changeQuestion(index, patch)} />
        </fieldset>
      ))}
      {stop.questions.length < LIMITS.maxQuestions && (
        <div>
          <button type="button" className="btn-small" onClick={() => onChange({ questions: [...stop.questions, newQuestion()] })}>
            Add another question
          </button>
          <p className="mt-1.5 text-sm text-muted">With more than one, each game picks one at random.</p>
        </div>
      )}
    </>
  );
}

function QuestionFields({ question, onChange }: { question: TrailQuestion; onChange: (patch: Partial<TrailQuestion>) => void }) {
  return (
    <>
      <Text label="Question text" value={question.text} max={LIMITS.question} rows={2} onChange={(text) => onChange({ text })} />
      <fieldset>
        <legend className="font-semibold">Answers</legend>
        <p className="text-sm text-muted">Select the correct one. Players see them in a random order.</p>
        <ul className="mt-2 grid gap-2">
          {question.options.map((option, index) => (
            <li key={option.id} className="flex items-center gap-3">
              <input
                type="radio"
                name={`correct-${question.id}`}
                className="size-5 shrink-0 accent-royal"
                aria-label={`Answer ${index + 1} is correct`}
                checked={question.correctOptionId === option.id}
                onChange={() => onChange({ correctOptionId: option.id })}
              />
              <input
                className="input"
                aria-label={`Answer ${index + 1}`}
                value={option.text}
                maxLength={LIMITS.option}
                onChange={(event) => onChange({ options: replaceAt(question.options, index, { ...option, text: event.target.value }) })}
              />
              {question.options.length > LIMITS.minOptions && (
                <Small
                  label={`Remove answer ${index + 1}`}
                  onClick={() =>
                    onChange({
                      options: without(question.options, index),
                      correctOptionId: question.correctOptionId === option.id ? null : question.correctOptionId,
                    })
                  }
                >
                  Remove
                </Small>
              )}
            </li>
          ))}
        </ul>
        {question.options.length < LIMITS.maxOptions && (
          <button
            type="button"
            className="btn-small mt-3"
            onClick={() => onChange({ options: [...question.options, { id: crypto.randomUUID(), text: "" }] })}
          >
            Add an answer
          </button>
        )}
      </fieldset>
      <Text
        label="Explanation"
        hint="Shown after answering, whether they got it right or not."
        value={question.explanation}
        max={LIMITS.explanation}
        rows={2}
        onChange={(explanation) => onChange({ explanation })}
      />
    </>
  );
}

function Section({ title, controls, children }: { title: string; controls?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel grid gap-5 p-5 sm:p-7" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>{title}</h2>
        {controls && <div className="flex gap-2">{controls}</div>}
      </div>
      {children}
    </section>
  );
}

function Small({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="btn-small" aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

function Text({
  label,
  hint,
  value,
  max,
  rows,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  max: number;
  rows?: number;
  onChange: (value: string) => void;
}) {
  const shared = {
    className: "input mt-1.5 py-2.5",
    value,
    maxLength: max,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <label className="block">
      <span className="font-semibold">{label}</span>
      {hint && <span className="block text-sm text-muted">{hint}</span>}
      {rows ? <textarea rows={rows} {...shared} /> : <input {...shared} />}
      {value.length > max * 0.8 && (
        <span className="block text-right text-sm text-muted">
          {value.length} of {max}
        </span>
      )}
    </label>
  );
}

function Whole({ label, hint, value, max, onChange }: { label: string; hint: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="font-semibold">{label}</span>
      <span className="block text-sm text-muted">{hint}</span>
      <input
        className="input mt-1.5"
        inputMode="numeric"
        value={value === 0 ? "" : value}
        onChange={(event) => onChange(Math.min(max, Number(event.target.value.replace(/\D/g, "")) || 0))}
      />
    </label>
  );
}

function Check({
  type,
  name,
  label,
  checked,
  onChange,
}: {
  type: "radio" | "checkbox";
  name?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <input type={type} name={name} className="size-5 accent-royal" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

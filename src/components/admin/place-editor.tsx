"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { discardPlace, publishPlaceDraft, returnPlace, savePlaceText, sendPlaceForReview, uploadPhoto } from "@/app/admin/actions";
import { Section, Text } from "@/components/admin/fields";
import { PinPicker } from "@/components/admin/pin-picker";
import { ProblemList } from "@/components/admin/problem-list";
import { PlaceCard } from "@/components/campus/place-card";
import { FormMessage } from "@/components/form-message";
import { PLACE_LIMITS, type PlaceContent } from "@/lib/place-content";
import type { Problem } from "@/lib/trail-content";
import type { ActionResult } from "@/server/run-action";
import type { PlaceForEditing } from "@/server/services/places";

export function PlaceEditor({ place }: { place: PlaceForEditing }) {
  const router = useRouter();
  const [content, setContent] = useState(place.content);
  const [revision, setRevision] = useState(place.revision);
  const [draftStatus, setDraftStatus] = useState(place.draftStatus);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [note, setNote] = useState("");
  const problemsRef = useRef<HTMLDivElement>(null);
  const name = content.name.trim() || "Unnamed place";

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (problems.length > 0) problemsRef.current?.focus();
  }, [problems]);

  function change(patch: Partial<PlaceContent>) {
    setContent((previous) => ({ ...previous, ...patch }));
    setDirty(true);
    setStatus("");
  }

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

  /** Saves if there's anything to save, and returns the revision to act on. */
  async function save(): Promise<number | null> {
    if (!dirty && draftStatus) return revision;
    const saved = await call(savePlaceText({ id: place.id, revision, content }));
    if (!saved) return null;
    setRevision(saved.data);
    setDraftStatus("DRAFT");
    setDirty(false);
    return saved.data;
  }
  const finish = (action: typeof publishPlaceDraft, done: string) =>
    run(async () => {
      const current = await save();
      if (current === null) return;
      const result = await call(action({ id: place.id, revision: current }));
      if (!result) return;
      if (result.data.problems.length > 0) return setProblems(result.data.problems);
      router.push(`/admin/places?done=${done}`);
    });

  const addPhoto = (file: File) =>
    run(async () => {
      const form = new FormData();
      form.set("photo", file);
      const added = await call(uploadPhoto(form));
      if (added) change({ photo: { id: added.data, alt: "" } });
    });

  return (
    <div className="pb-28">
      <h1>{name}</h1>
      <p className="mt-2 text-muted">
        {place.map.name} campus.{" "}
        {place.visibility === "LIVE" && "Live. Your changes stay private until they're published."}
        {place.visibility === "HIDDEN" && "Hidden from players. Publishing puts it back on the map."}
        {place.visibility === "NEW" && "Not published yet. Only staff can see it."}
        {draftStatus === "IN_REVIEW" && " Waiting for review. Saving a change takes it out of review."}
      </p>
      {place.reviewNote && draftStatus === "DRAFT" && (
        <p className="mt-4 rounded-lg border-2 border-sun bg-surface px-4 py-3">
          <strong>Sent back with a note:</strong> {place.reviewNote}
        </p>
      )}

      <fieldset disabled={busy} className="mt-8 grid grid-cols-1 gap-8">
        <Section title="About this place">
          <Text label="Name" value={content.name} max={PLACE_LIMITS.name} onChange={(value) => change({ name: value })} />
          <Text
            label="What's there"
            hint="One or two sentences. Check that offices and services are still here."
            value={content.about}
            max={PLACE_LIMITS.about}
            rows={3}
            onChange={(about) => change({ about })}
          />
          <Text
            label="Fun fact"
            hint="Something people will remember. Use facts you can confirm."
            value={content.funFact}
            max={PLACE_LIMITS.funFact}
            rows={3}
            onChange={(funFact) => change({ funFact })}
          />
          <Text
            label="Clue"
            hint="Helps someone who has been here find it again. Don't use its name."
            value={content.clue}
            max={PLACE_LIMITS.clue}
            rows={2}
            onChange={(clue) => change({ clue })}
          />
        </Section>

        <Section title="Position">
          <p>Click the building on the map. Dots show places already on it.</p>
          <PinPicker map={place.map} at={content} name={name} others={place.others} onMove={(spot) => change(spot)} />
        </Section>

        <Section title="Photo (optional)">
          <div>
            <label htmlFor="photo" className="font-semibold">
              {content.photo ? "Replace the photo" : "Add a photo"}
            </label>
            <p id="photo-hint" className="text-sm text-muted">
              JPEG, PNG or WebP, up to 8 MB. Use only photos you have permission to use, including from anyone who can be recognized.
            </p>
            <input
              id="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby="photo-hint"
              className="mt-2 block min-h-11 w-full"
              onChange={(event) => {
                const file = event.target.files?.[0];
                // Lets the same file be chosen again after a problem.
                event.target.value = "";
                if (file) void addPhoto(file);
              }}
            />
          </div>
          {content.photo && (
            <>
              <Text
                label="Describe the photo"
                hint="Read aloud to people who can't see it."
                value={content.photo.alt}
                max={PLACE_LIMITS.photoAlt}
                onChange={(alt) => content.photo && change({ photo: { ...content.photo, alt } })}
              />
              <button type="button" className="btn-small justify-self-start" onClick={() => change({ photo: null })}>
                Remove photo
              </button>
            </>
          )}
        </Section>

        {place.canPublish && draftStatus === "IN_REVIEW" && !dirty && (
          <Section title="Send back to the writer">
            <Text label="What needs to change?" value={note} max={500} rows={3} onChange={setNote} />
            <button
              type="button"
              className="btn-quiet justify-self-start"
              onClick={() =>
                run(async () => {
                  if (await call(returnPlace({ id: place.id, revision, note }))) router.push("/admin/places?done=returned");
                })
              }
            >
              Send back
            </button>
          </Section>
        )}
      </fieldset>

      <section className="mt-8" aria-labelledby="preview">
        <h2 id="preview">What players see</h2>
        <div className="game mt-3 rounded-lg bg-page p-4 font-body text-ink sm:p-6">
          <div className="panel p-5 sm:p-7">
            <h3 className="text-3xl sm:text-4xl">{name}</h3>
            <PlaceCard place={content} />
          </div>
        </div>
      </section>

      <div ref={problemsRef} tabIndex={-1}>
        {problems.length > 0 && <ProblemList problems={problems} />}
      </div>

      {/* Stays put on a very short or zoomed-in screen, where it would cover the form. */}
      <div className="inset-x-0 bottom-0 border-t border-line bg-surface px-5 py-3 [@media(min-height:34rem)]:fixed">
        <div className="mx-auto grid max-w-5xl gap-2">
          <FormMessage message={message} />
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              className="btn-quiet"
              disabled={busy || !dirty}
              onClick={() =>
                run(async () => {
                  if ((await save()) !== null) setStatus("Draft saved.");
                })
              }
            >
              Save draft
            </button>
            {place.canPublish ? (
              <button
                type="button"
                className="btn"
                disabled={busy || (!dirty && !draftStatus)}
                onClick={() => finish(publishPlaceDraft, "published")}
              >
                Publish
              </button>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={busy || (!dirty && draftStatus !== "DRAFT")}
                onClick={() => finish(sendPlaceForReview, "submitted")}
              >
                Send for review
              </button>
            )}
            {draftStatus && (
              <button
                type="button"
                className="min-h-11 cursor-pointer px-2 font-semibold text-bad underline underline-offset-4"
                disabled={busy}
                onClick={() => {
                  const isNew = place.visibility === "NEW";
                  const question = isNew
                    ? "Delete this place? It was never published, so this can't be undone."
                    : "Discard all unpublished changes? The published version stays as it is.";
                  if (!window.confirm(question)) return;
                  void run(async () => {
                    if (!(await call(discardPlace({ id: place.id, revision })))) return;
                    setDirty(false);
                    router.push("/admin/places?done=discarded");
                  });
                }}
              >
                {place.visibility === "NEW" ? "Delete place" : "Discard changes"}
              </button>
            )}
            <p role="status" className="text-sm font-semibold text-muted">
              {status || (dirty ? "Unsaved changes" : "")}
            </p>
            {!dirty && (
              <Link href="/admin/places" className="link ml-auto">
                All places
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

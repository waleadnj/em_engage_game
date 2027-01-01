"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { resetCampus, savePlace } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { FormMessage } from "@/components/form-message";
import { useSound } from "@/components/scene/use-sound";
import { settingIsOn, useSetting } from "@/components/scene/use-setting";
import { PlaceCard } from "@/components/campus/place-card";
import type { CampusMap } from "@/content/campus-maps";
import type { Place } from "@/lib/place-content";
import { distance, fly, LANDING_RANGE, LEAVE_RANGE, nearest, placeBelow, placeTapped, steerToward, viewFor, type Flyer } from "./campus-flight";
import { clearMist, drawCampus, makeMist } from "./draw-campus";

/** However long a clue is, this much of the map stays open for flying, in screen pixels. */
const OPEN_SKY = 150;
/** How many places to find before the clues open. */
const CLUES_OPEN_AT = 3;

/** A solid backing keeps words readable over any part of the map. */
const HUD_BUTTON = "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-navy/95 px-3 hover:text-sun";

type Card = { place: Place; isNew: boolean };
type Note = { good: boolean; text: string };
type Live = { found: ReadonlySet<string>; searching: boolean; stopped: boolean; hint: Place | undefined };

const wantsLessMotion = () => settingIsOn("motion-paused") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Props = { map: CampusMap; places: Place[]; initialFound: string[]; initialSolved: string[] };

/** Starting over puts a fresh map in place of the old one. */
export function CampusExplorer(props: Props) {
  const [round, setRound] = useState(0);
  const fresh = round > 0 && { initialFound: [], initialSolved: [] };
  return <Explorer key={round} {...props} {...fresh} restarted={round > 0} onReset={() => setRound(round + 1)} />;
}

function Explorer({ map, places, initialFound, initialSolved, restarted, onReset }: Props & { restarted: boolean; onReset: () => void }) {
  const [found, setFound] = useState<ReadonlySet<string>>(() => new Set(initialFound));
  const [solved, setSolved] = useState<ReadonlySet<string>>(() => new Set(initialSolved));
  const [card, setCard] = useState<Card | null>(null);
  const [target, setTarget] = useState<Place | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** A place already found that the osprey is over now. */
  const [below, setBelow] = useState<Place | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  /** Choosing a clue's answer from a list instead of flying there. */
  const [picking, setPicking] = useState(false);
  const [resetting, startReset] = useTransition();
  const sound = useSound();
  const [paused, setPaused] = useSetting("motion-paused");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardHeading = useRef<HTMLHeadingElement>(null);
  const clueHeading = useRef<HTMLHeadingElement>(null);
  const wasSearching = useRef(false);

  const searching = target !== null;
  const missing = useMemo(() => places.filter((place) => !found.has(place.id)), [places, found]);
  const unsolved = places.filter((place) => found.has(place.id) && !solved.has(place.id));

  // The flight itself lives outside React, which only hears about landings.
  const flyer = useRef<Flyer>({ ...map.start, vx: 0, vy: 0, heading: 0 });
  const goingTo = useRef<Place | null>(null);
  const leaving = useRef<string | null>(null);
  const live = useRef<Live>({ found, searching, stopped: false, hint: undefined });
  const arrive = useRef<(place: Place) => void>(() => {});

  async function save(place: Place, isSolved: boolean) {
    setMessage(null);
    const result = await savePlace({ mapId: map.id, placeId: place.id, solved: isSolved }).catch(() => null);
    if (!result?.ok) return setMessage(result?.message ?? "We couldn't save that. Check your connection. You can keep exploring.");
    if (result.data.length === 0) return;
    sound.play("clear");
    setNewBadges((previous) => [...previous, ...result.data.map((badge) => badge.name)]);
  }

  function open(place: Place) {
    const isNew = !found.has(place.id);
    canvasRef.current?.scrollIntoView({ block: "nearest" });
    setCard({ place, isNew });
    setShowHint(false);
    setNote(null);
    setNewBadges([]);
    if (!isNew) return;
    sound.play("correct");
    setFound(new Set([...found, place.id]));
    void save(place, false);
  }

  useEffect(() => {
    live.current = { found, searching, stopped: card !== null || asking || picking, hint: showHint ? (target ?? undefined) : undefined };
    arrive.current = open;
  });

  function returnToMap() {
    canvasRef.current?.focus({ preventScroll: true });
    canvasRef.current?.scrollIntoView({ block: "nearest" });
  }

  useEffect(() => {
    if (card) cardHeading.current?.focus();
    // Closed, so back to the map.
    else if (leaving.current) returnToMap();
  }, [card]);
  useEffect(() => {
    if (restarted) returnToMap();
  }, [restarted]);
  useEffect(() => {
    if (target) {
      clueHeading.current?.focus({ preventScroll: true });
      canvasRef.current?.scrollIntoView({ block: "nearest" });
    } else if (wasSearching.current) returnToMap();
    wasSearching.current = target !== null;
  }, [target]);

  function closeCard() {
    if (card) leaving.current = card.place.id;
    setCard(null);
    setNewBadges([]);
  }

  function reset() {
    setMessage(null);
    startReset(async () => {
      const result = await resetCampus(map.id).catch(() => null);
      if (result?.ok) onReset();
      else setMessage(result?.message ?? "We couldn't reach the server. Check your connection and try again.");
    });
  }

  function flyTo(place: Place) {
    setNote(null);
    // Straight there, for anyone who prefers less motion or whose map didn't load.
    if (failed || wantsLessMotion()) {
      flyer.current = { ...flyer.current, x: place.x, y: place.y, vx: 0, vy: 0 };
      return open(place);
    }
    if (distance(place, flyer.current) <= LANDING_RANGE) leaving.current = null;
    goingTo.current = place;
    canvasRef.current?.scrollIntoView({ block: "nearest" });
  }

  function nextClue(after: ReadonlySet<string>) {
    const choices = places.filter((place) => found.has(place.id) && !after.has(place.id));
    // The farthest one, so each clue means crossing campus.
    const far = choices.toSorted((a, b) => distance(b, flyer.current) - distance(a, flyer.current))[0] ?? null;
    setTarget(far);
    setShowHint(false);
    if (far) goingTo.current = null;
  }

  function guess(place: Place | undefined) {
    if (!target) return;
    if (!place) return setNote({ good: false, text: "There's no building on your list right here. Fly over one, then land." });
    if (place.id !== target.id) {
      sound.play("wrong");
      return setNote({ good: false, text: `That's ${place.name}. Not this time.` });
    }
    sound.play("correct");
    const after = new Set([...solved, place.id]);
    setSolved(after);
    setNewBadges([]);
    setNote({ good: true, text: `Yes! That's ${place.name}.` });
    void save(place, true);
    nextClue(after);
  }
  /** What Enter, or the button on the map, does: answer a clue, or visit the place below. */
  const land = useRef(() => {});
  const visit = useRef<(place: Place) => void>(() => {});
  useEffect(() => {
    land.current = () => {
      const place = placeBelow(places.filter((candidate) => found.has(candidate.id)), flyer.current);
      if (searching) guess(place);
      else if (place) open(place);
    };
    visit.current = flyTo;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const mist = makeMist(map);
    for (const place of places) if (live.current.found.has(place.id)) clearMist(mist, place.x, place.y);
    const image = new Image();
    let ready = false;
    image.onload = () => (ready = true);
    image.onerror = () => setFailed(true);
    image.src = map.image;

    const held = new Set<string>();
    let pointer: { x: number; y: number } | null = null;
    let press: { x: number; y: number; at: number } | null = null;
    let over: string | undefined;
    let screen = { width: 0, height: 0 };
    let zoom = 1;
    let covered = 0;
    let frame = 0;
    let last = 0;
    let visible = true;
    let cleared = { x: -1000, y: -1000 };

    const resizer = new ResizeObserver(() => {
      screen = { width: canvas.clientWidth, height: canvas.clientHeight };
      const density = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = screen.width * density;
      canvas.height = screen.height * density;
      ctx.setTransform(density, 0, 0, density, 0, 0);
      zoom = screen.width < 640 ? 0.9 : 1.3;
    });
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    watcher.observe(canvas);

    const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const keydown = (event: KeyboardEvent) => {
      const { target: on } = event;
      // Arrow keys belong to a list of choices while one is in use.
      if (on instanceof HTMLInputElement || live.current.stopped) return;
      if (ARROWS[event.key]) {
        event.preventDefault();
        held.add(event.key);
        goingTo.current = null;
      }
      if ((event.key === "Enter" || event.key === " ") && on === canvas) {
        event.preventDefault();
        land.current();
      }
    };
    const keyup = (event: KeyboardEvent) => held.delete(event.key);
    const point = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const down = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      goingTo.current = null;
      point(event);
      press = { ...pointer!, at: event.timeStamp };
    };
    const move = (event: PointerEvent) => pointer && point(event);
    const release = (event: PointerEvent) => {
      const quick = press && pointer && event.timeStamp - press.at < 300 && distance(press, pointer) < 10;
      if (quick && !live.current.searching && !live.current.stopped) {
        // A tap on a pin, rather than a hold to fly.
        const view = viewFor(flyer.current, map, { width: screen.width / zoom, height: screen.height / zoom }, covered / zoom);
        const known = places.filter((place) => live.current.found.has(place.id));
        const tapped = placeTapped(known, { x: view.x + pointer!.x / zoom, y: view.y + pointer!.y / zoom });
        if (tapped) visit.current(tapped);
      }
      pointer = press = null;
    };
    const letGo = () => {
      held.clear();
      pointer = null;
    };

    function steer() {
      const flying = flyer.current;
      if (goingTo.current) return steerToward(flying, goingTo.current);
      let [x, y] = [0, 0];
      for (const name of held) {
        x += ARROWS[name]![0];
        y += ARROWS[name]![1];
      }
      if (x || y || !pointer) return { x, y };
      const view = viewFor(flying, map, { width: screen.width / zoom, height: screen.height / zoom }, covered / zoom);
      return steerToward(flying, { x: view.x + pointer.x / zoom, y: view.y + pointer.y / zoom });
    }

    function loop(ms: number) {
      frame = requestAnimationFrame(loop);
      const seconds = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      if (!visible || !ready || screen.width === 0) return;
      const { found: known, searching: looking, stopped, hint } = live.current;
      const cover = looking ? Math.max(0, Math.min(overlayRef.current!.offsetHeight, screen.height - OPEN_SKY)) : 0;
      // Nothing bobs, twinkles or flaps by itself. The osprey still goes where it's steered.
      const calm = wantsLessMotion();
      covered += (cover - covered) * (calm ? 1 : Math.min(1, 6 * seconds));
      if (stopped) letGo();
      else {
        flyer.current = fly(flyer.current, steer(), map, seconds);
        const here = flyer.current;
        // Only after moving a little. Clearing the same spot every frame would wear its soft edge away.
        if (distance(cleared, here) > 24) {
          clearMist(mist, here.x, here.y);
          cleared = { x: here.x, y: here.y };
        }
        const left = places.find((place) => place.id === leaving.current);
        if (left && distance(left, here) > LEAVE_RANGE) leaving.current = null;
        const below = placeBelow(places, here);
        const familiar = below && known.has(below.id) ? below : undefined;
        if (familiar?.id !== over) {
          over = familiar?.id;
          setBelow(familiar ?? null);
        }
        const chosen = goingTo.current;
        if (chosen && below?.id === chosen.id && distance(chosen, here) < 6) goingTo.current = null;
        // New places open as you reach them. Known ones open only when asked for.
        const wanted = below && (!known.has(below.id) || (chosen?.id === below.id && goingTo.current === null));
        if (!looking && wanted && below.id !== leaving.current && (!chosen || chosen.id === below.id)) {
          goingTo.current = null;
          // Stop now. Waiting for React to say so would let the next frame land here again.
          live.current = { ...live.current, stopped: true };
          arrive.current(below);
        }
      }
      drawCampus(ctx, screen, zoom, { map, places, image, mist, flyer: flyer.current, found: known, searching: looking, hint, covered, time: calm ? 0 : ms / 1000 });
    }

    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", letGo);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", letGo);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
    };
  }, [map, places]);

  const cluesOpen = places.length > 0 && found.size >= Math.min(CLUES_OPEN_AT, places.length);
  return (
    <>
      <div className="relative">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          aria-label={`Map of the ${map.name} campus from above. Fly with the arrow keys, or use the buttons below.`}
          role="application"
          className={`peer block min-h-80 w-full touch-none bg-navy select-none focus-visible:outline-none focus-visible:shadow-none ${searching ? "h-[80svh] sm:h-[70vh]" : "h-[62vh]"}`}
        />
        {/* The map's focus outline, drawn over its edge. */}
        <div className="pointer-events-none absolute inset-0 hidden border-4 border-sun outline-3 -outline-offset-7 outline-navy peer-focus-visible:block" />
        {/* Taps pass through to the map, except on the buttons. */}
        <div ref={overlayRef} className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-5xl px-4 pt-3 sm:px-5">
          <div className="mb-2 flex items-start justify-between gap-2 font-game text-lg leading-none text-white">
            <p className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-navy/95 px-3">
              <span className="text-sun">{searching ? "Solved" : "Found"}</span>{" "}
              {searching ? `${solved.size}/${found.size}` : `${found.size}/${places.length}`}
            </p>
            <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPaused(!paused)} className={`${HUD_BUTTON} motion-reduce:hidden`}>
                {paused ? "Play motion" : "Pause motion"}
              </button>
              <button type="button" aria-pressed={sound.on} onClick={sound.toggle} className={HUD_BUTTON}>
                Sound <span aria-hidden="true">{sound.on ? "on" : "off"}</span>
              </button>
            </div>
          </div>
          <div className="mx-auto grid max-w-3xl gap-2">
            {target && (
              <section className="rounded-lg border-2 border-sky bg-navy/95 px-4 py-3 sm:flex sm:items-center sm:gap-5" aria-labelledby="clue">
                <h1 id="clue" ref={clueHeading} tabIndex={-1} className="flex-1 text-base leading-snug text-wrap sm:text-lg">
                  {target.clue}
                </h1>
                <div className="pointer-events-auto mt-2 flex w-fit shrink-0 flex-wrap gap-2 sm:mt-0">
                  <button className="btn-small min-h-10" onClick={() => setShowHint(true)} disabled={showHint}>
                    Hint
                  </button>
                  <button
                    className="btn-small min-h-10"
                    onClick={() => {
                      setNote(null);
                      setPicking(true);
                    }}
                  >
                    Use a list
                  </button>
                  <button
                    className="btn-small min-h-10"
                    onClick={() => {
                      setTarget(null);
                      setNote(null);
                      setNewBadges([]);
                    }}
                  >
                    Stop
                  </button>
                </div>
              </section>
            )}
            <p
              role="status"
              className={`rounded-lg bg-navy/95 px-4 py-2 font-game text-base leading-snug empty:hidden sm:text-lg ${note?.good ? "text-good" : "text-bad"}`}
            >
              {note?.text}
            </p>
            {!card && <NewBadges names={newBadges} />}
          </div>
        </div>
        {searching && (
          <button type="button" className="btn absolute right-4 bottom-4" onClick={() => land.current()}>
            Land here
          </button>
        )}
        {!searching && !card && below && (
          <button type="button" className="btn absolute right-4 bottom-4 max-w-[60%]" onClick={() => land.current()}>
            Visit {below.name.replace(/ \(.*/, "")}
          </button>
        )}
      </div>

      <div className="mx-auto grid max-w-3xl gap-6 px-4 pt-6 pb-16 sm:pt-8">
        {failed && <FormMessage message="The map picture didn't load. Reload the page, or use the list below." />}
        {!card && !asking && <FormMessage message={message} />}

        {target ? (
          <p className="text-lg leading-relaxed">
            The clue is at the top of the map. Fly to the place it describes from memory, then choose <strong>Land here</strong>.
          </p>
        ) : (
          <section className="panel p-5 sm:p-7" aria-labelledby="explore">
            <h1 id="explore">{places.length === 0 ? "Nothing on this map yet" : missing.length === 0 ? "You've found every place!" : `Explore the ${map.name} campus`}</h1>
            {missing.length > 0 && (
              <p className="mt-3 text-lg leading-relaxed">
                Fly with the arrow keys, or hold the map to fly toward your finger. Clear the mist and watch for gold stars.
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              {missing.length > 0 && (
                <button className="btn" onClick={() => flyTo(nearest(missing, flyer.current)!)}>
                  Fly me to the nearest one
                </button>
              )}
              {cluesOpen && unsolved.length > 0 && (
                <button className={missing.length > 0 ? "btn-quiet" : "btn"} onClick={() => nextClue(solved)}>
                  Solve clues
                </button>
              )}
              {solved.size > 0 && unsolved.length === 0 && (
                <button
                  className="btn-quiet"
                  onClick={() => {
                    setSolved(new Set());
                    nextClue(new Set());
                  }}
                >
                  Play the clues again
                </button>
              )}
              {found.size > 0 && (
                <button
                  className="btn-quiet"
                  onClick={() => {
                    setMessage(null);
                    setAsking(true);
                  }}
                >
                  Start over
                </button>
              )}
            </div>
            {!cluesOpen && places.length > 0 && <p className="mt-4 text-muted">Find {Math.min(CLUES_OPEN_AT, places.length)} places to open the clues, where you find them again from memory.</p>}
          </section>
        )}

        {!searching && found.size > 0 && (
          <section aria-labelledby="found">
            <h2 id="found">Places you&apos;ve found</h2>
            <p className="mt-1 text-muted">Visit any of them again. Choose one here, tap its pin, or fly over it.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {places
                .filter((place) => found.has(place.id))
                .map((place) => (
                  <li key={place.id}>
                    <button
                      className="flex min-h-11 w-full cursor-pointer items-center rounded-lg border border-sky bg-white/7 px-4 py-2 text-left hover:border-sky"
                      onClick={() => flyTo(place)}
                    >
                      {place.name}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>

      {card && (
        <Dialog key={card.place.id} labelledBy="place" onClose={closeCard}>
          {card.isNew && <p className="mb-3 font-game text-lg leading-none text-good">New place found!</p>}
          <h2 id="place" ref={cardHeading} tabIndex={-1} className="pr-10 text-3xl">
            {card.place.name}
          </h2>
          <PlaceCard place={card.place} />
          <div className="mt-6 grid gap-4">
            <NewBadges names={newBadges} />
            <FormMessage message={message} />
            <button className="btn justify-self-start" onClick={closeCard}>
              Back to the map
            </button>
          </div>
        </Dialog>
      )}

      {picking && target && (
        <Dialog labelledBy="pick" onClose={() => setPicking(false)}>
          <h2 id="pick" className="pr-10 text-xl sm:text-2xl">
            {target.clue}
          </h2>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {places
              .filter((place) => found.has(place.id))
              .toSorted((a, b) => a.name.localeCompare(b.name))
              .map((place) => (
                <li key={place.id}>
                  <button
                    className="btn-quiet w-full"
                    onClick={() => {
                      setPicking(false);
                      guess(place);
                    }}
                  >
                    {place.name}
                  </button>
                </li>
              ))}
          </ul>
        </Dialog>
      )}

      {asking && (
        <Dialog labelledBy="start-over" onClose={() => setAsking(false)}>
          <h2 id="start-over" className="pr-10 text-3xl">
            Start the map over?
          </h2>
          <p className="mt-3 text-lg leading-relaxed">
            The mist comes back, and you&apos;ll find the places and solve their clues again. You keep your badges and points.
          </p>
          <div className="mt-6 grid gap-4">
            <FormMessage message={message} />
            <div className="flex flex-wrap gap-3">
              <button className="btn" onClick={reset} disabled={resetting}>
                Yes, start over
              </button>
              <button className="btn-quiet" onClick={() => setAsking(false)}>
                Keep my progress
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

function NewBadges({ names }: { names: string[] }) {
  return (
    <div role="status" className="grid gap-2 empty:hidden">
      {names.map((name) => (
        <p key={name} className="rounded-lg bg-tint px-5 py-3 font-game text-lg text-sun">
          New badge: {name}
        </p>
      ))}
    </div>
  );
}

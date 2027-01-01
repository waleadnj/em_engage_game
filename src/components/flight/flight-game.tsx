"use client";

import { useEffect, useRef, useState } from "react";
import { useSetting } from "@/components/scene/use-setting";
import { useSound } from "@/components/scene/use-sound";
import { fitCanvas, type Stage } from "@/components/scene/canvas";
import { drawFlight, type Effect } from "./draw-flight";
import { advance, HEIGHT, makeCourse, newFlight, STEP, type Input } from "./flight-sim";

type Props = {
  /** The stop being flown to, counting from 1 for the second stop. */
  leg: number;
  seed: number;
  destination: string;
  /** Shows how to play and waits for the player to begin. */
  explain: boolean;
  onLand: (result: { caught: number; total: number }) => void;
  onSkip: () => void;
  headingRef: React.Ref<HTMLHeadingElement>;
};

export function FlightGame({ leg, seed, destination, explain, onLand, onSkip, headingRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "flying" | "paused">(explain ? "ready" : "flying");
  const [fish, setFish] = useState(0);
  const [, setFlightsOff] = useSetting("flights-off");
  const sound = useSound();
  // The game loop reads these without restarting.
  const live = useRef({ phase, onLand, playSound: sound.play });
  useEffect(() => {
    live.current = { phase, onLand, playSound: sound.play };
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    let stage: Stage | null = null;
    let effects: Effect[] = [];
    const flight = newFlight(makeCourse(leg, seed));
    const keys = { up: false, down: false };
    // With a finger or mouse, holding rises and letting go dives.
    let pointer: "none" | "held" | "free" = "none";
    let frame = 0;
    let last = 0;
    let owed = 0;
    let landed = 0;

    const input = (): Input => {
      if (keys.up !== keys.down) return keys.up ? "rise" : "dive";
      if (pointer === "held") return "rise";
      return pointer === "free" ? "dive" : "glide";
    };

    function key(event: KeyboardEvent, down: boolean) {
      const onButton = event.target instanceof HTMLButtonElement;
      const up = event.key === "ArrowUp" || (event.key === " " && !onButton);
      if (event.key === "Escape" && down && !event.repeat) {
        setPhase((current) => (current === "flying" ? "paused" : current === "paused" ? "flying" : current));
      }
      if (!up && event.key !== "ArrowDown") return;
      // These keys scroll the page as usual until the flight is under way.
      if (down && live.current.phase !== "flying") return;
      event.preventDefault();
      pointer = "none";
      if (up) keys.up = down;
      else keys.down = down;
    }
    const keydown = (event: KeyboardEvent) => key(event, true);
    const keyup = (event: KeyboardEvent) => key(event, false);
    const press = (event: PointerEvent) => {
      event.preventDefault();
      pointer = "held";
    };
    const release = () => {
      if (pointer === "held") pointer = "free";
    };
    const leave = () => {
      keys.up = keys.down = false;
      setPhase((current) => (current === "flying" ? "paused" : current));
    };
    const visibility = () => document.hidden && leave();

    function paint(ms: number, paused = false) {
      if (stage) drawFlight(stage, flight, effects, ms / 1000, paused);
    }

    function loop(ms: number) {
      frame = requestAnimationFrame(loop);
      const passed = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      if (live.current.phase !== "flying") return paint(flight.time * 1000, true);
      // Fixed steps make the flight play the same on every screen.
      owed += passed;
      while (owed >= STEP) {
        owed -= STEP;
        const happened = advance(flight, input());
        if (!happened) continue;
        effects = [...effects.slice(-5), { kind: happened, x: flight.x, y: flight.y, at: ms / 1000 }];
        live.current.playSound(happened === "catch" ? "catch" : "bump");
        setFish(flight.fish);
      }
      paint(ms);
      if (flight.done) {
        landed ||= ms;
        // A moment on the nest before the question.
        if (ms - landed > 600) {
          cancelAnimationFrame(frame);
          live.current.onLand({ caught: flight.fish, total: flight.course.fish.length });
        }
      }
    }

    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", visibility);
    canvas.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    const resizer = new ResizeObserver(() => {
      stage = fitCanvas(canvas, canvas.clientHeight / HEIGHT, stage);
    });
    resizer.observe(canvas);
    frame = requestAnimationFrame((ms) => {
      last = ms;
      loop(ms);
    });
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [leg, seed]);

  const overlay = "outlined min-h-11 cursor-pointer px-2 font-game text-lg leading-none text-white hover:text-sun";
  return (
    <section aria-labelledby="flight-heading">
      <h1 id="flight-heading" ref={headingRef} tabIndex={-1} className="sr-only">
        Flying to {destination}. This part is visual and optional. Choose Skip flight to go straight to the question.
      </h1>
      <div className="relative">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="The osprey flies over a lake as fish leap from the water."
          className="pixelated block h-64 w-full touch-none bg-royal select-none sm:h-96"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex max-w-5xl items-start justify-between px-2 pt-1 sm:px-4">
          <p className="outlined px-2 pt-3.5 font-game text-lg leading-none text-white">
            <span className="text-sun">Fish</span> {fish}
          </p>
          <button type="button" onClick={onSkip} className={`${overlay} pointer-events-auto`}>
            Skip flight
          </button>
        </div>
        {phase === "flying" && (
          <button type="button" onClick={() => setPhase("paused")} className={`${overlay} absolute right-2 bottom-0 sm:right-4`}>
            Pause
          </button>
        )}
      </div>

      <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 sm:pt-8">
        {phase === "flying" ? (
          <p className="text-center text-lg text-muted">
            Arrow keys to rise and dive. On a touchscreen, hold to rise and let go to dive.
          </p>
        ) : (
          <div className="panel animate-window grid gap-5 p-5 text-lg sm:p-7">
            <h2 className="text-2xl text-sun sm:text-3xl">{phase === "ready" ? `Fly to ${destination}` : "Paused"}</h2>
            <ul className="grid gap-2 leading-relaxed">
              <li>
                <strong>Keyboard:</strong> press the up arrow to rise and the down arrow to dive.
              </li>
              <li>
                <strong>Touch or mouse:</strong> hold the picture to rise, and let go to dive.
              </li>
              <li>Meet each gold fish at the top of its leap to catch it. Dodge pines, storm clouds and gulls, or you&apos;ll drop one.</li>
              <li>Fish are just for fun. They don&apos;t change your points.</li>
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn" onClick={() => setPhase("flying")}>
                {phase === "ready" ? "Take off" : "Keep flying"}
              </button>
              <button
                type="button"
                className="btn-quiet"
                onClick={() => {
                  setFlightsOff(true);
                  onSkip();
                }}
              >
                Turn flights off
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

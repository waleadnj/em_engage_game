"use client";

import { useEffect, useRef } from "react";
import { useSetting } from "./use-setting";
import { drawScene, groundY, perchY, stopX, type Bird, type StopState } from "./draw-scene";

const FLIGHT_SECONDS = 1.5;

type Props = {
  /** Without stops, the osprey simply flies on: used on the title and menu screens. */
  stops?: StopState[];
  /** How far down the free-flying osprey sits, from 0 to 1. */
  altitude?: number;
  className?: string;
};

/** The game world, with its pause control. Put it in a positioned box. It repeats nothing that isn't also in text, apart from the scenery itself. */
export function PixelScene({ stops, altitude = 0.42, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopsRef = useRef(stops);
  const [paused, setPaused] = useSetting("motion-paused");
  const pausedRef = useRef(paused);

  useEffect(() => {
    stopsRef.current = stops;
    pausedRef.current = paused;
  }, [stops, paused]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let visible = true;
    let size = { width: 0, height: 0 };
    let from = -1;
    let to = -1;
    let flightStart = 0;

    function resize() {
      const box = canvas.getBoundingClientRect();
      // Whole-number scaling keeps every pixel square and the same size.
      const scale = Math.max(2, Math.round(box.width / 420));
      size = { width: Math.ceil(box.width / scale), height: Math.ceil(box.height / scale) };
      canvas.width = size.width;
      canvas.height = size.height;
    }

    function paint(ms: number) {
      const still = calm.matches || pausedRef.current;
      const time = still ? 0 : ms / 1000;
      const { width, height } = size;
      const perch = perchY(groundY(height)) + 1;
      const current = stopsRef.current;
      let bird: Bird;
      let camera: number;

      if (!current) {
        const x = time * 26 + 1000;
        bird = { x, y: height * altitude + Math.sin(time * 1.6) * 4, flying: true };
        camera = x - width * 0.3;
      } else {
        const target = Math.max(0, current.findLastIndex((stop) => stop !== "ahead"));
        if (to === -1) from = to = target;
        if (target !== to) {
          from = to;
          to = target;
          flightStart = time;
        }
        const progress = still || from === to ? 1 : Math.min(1, (time - flightStart) / FLIGHT_SECONDS);
        const eased = progress < 0.5 ? 2 * progress * progress : 1 - (2 - 2 * progress) ** 2 / 2;
        const x = stopX(from) + (stopX(to) - stopX(from)) * eased;
        bird = { x, y: perch - Math.sin(progress * Math.PI) * height * 0.28, flying: progress < 1 };
        camera = x - Math.min(width * 0.42, 140);
      }
      drawScene(ctx, { ...size, camera: Math.round(camera), time, bird, stops: current ?? [] });
    }

    function loop(ms: number) {
      frame = requestAnimationFrame(loop);
      // 30 frames a second is plenty, and kinder to batteries.
      if (!visible || ms - last < 32) return;
      last = ms;
      paint(ms);
    }

    const resizer = new ResizeObserver(() => {
      resize();
      paint(last);
    });
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting));
    watcher.observe(canvas);
    resize();
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
    };
  }, [altitude]);

  const visited = stops?.filter((stop) => stop === "correct" || stop === "learned").length ?? 0;
  const label = stops
    ? `Trail map. ${visited} of ${stops.length} stops visited, ${stops.filter((stop) => stop === "correct").length} answered correctly.`
    : "An osprey flies over a lake and pine trees at sunset.";
  return (
    <>
      <canvas ref={canvasRef} role="img" aria-label={label} className={`pixelated block w-full bg-royal ${className}`} />
      <button
        type="button"
        onClick={() => setPaused(!paused)}
        className="outlined absolute right-3 bottom-0 z-1 min-h-9 cursor-pointer px-2 font-game text-xl leading-none text-white hover:text-sun motion-reduce:hidden"
      >
        {paused ? "Play motion" : "Pause motion"}
      </button>
    </>
  );
}

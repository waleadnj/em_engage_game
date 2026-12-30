import { drawFish, drawFlyingOsprey, drawGull, drawPerchedOsprey, drawPine, stamp, type Ctx } from "@/components/scene/art";
import { drawClouds, drawForest, drawLake, drawSky } from "@/components/scene/backdrop";
import type { Stage } from "@/components/scene/canvas";
import { drawPlatform } from "@/components/scene/draw-scene";
import { mix, PALETTE as P } from "@/components/scene/palette";
import { fishY, gullX, HEIGHT, PERCH, WATER, type Flight } from "./flight-sim";

const HORIZON = 74;

/** Something that just happened, shown for a moment where it happened. */
export type Effect = { kind: "catch" | "hit"; x: number; y: number; at: number };

function drawSplash(ctx: Ctx, x: number, age: number) {
  if (age <= 0 || age >= 1) return;
  for (let ring = 0; ring < 2; ring++) {
    const size = 4 + (age + ring * 0.25) * 13;
    ctx.strokeStyle = mix(P.white, P.blue, 0.2, (1 - age) * 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(x, WATER + 4, size, size * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const angle = -Math.PI / 2 + (i - 4) * 0.24;
    const reach = age * (15 + (i % 3) * 6);
    ctx.fillStyle = mix(P.white, P.blue, 0.15, 1 - age);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * reach, WATER + 3 + Math.sin(angle) * reach + age * age * 20, 1.1 - age * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEffect(ctx: Ctx, { kind, x, y }: Effect, age: number) {
  const count = kind === "catch" ? 12 : 8;
  ctx.globalCompositeOperation = kind === "catch" ? "screen" : "source-over";
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + 0.3;
    const reach = 5 + Math.sqrt(age) * (kind === "catch" ? 20 : 13);
    const [px, py] = [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + (kind === "hit" ? age * 10 : 0)];
    ctx.fillStyle = kind === "catch" ? mix(P.yellow, P.white, i % 2 ? 0.7 : 0.1, 1 - age) : mix(P.bark, P.white, i % 2 ? 0.75 : 0, 1 - age);
    ctx.beginPath();
    if (kind === "catch") {
      const size = 2.6 * (1 - age);
      ctx.moveTo(px, py - size);
      ctx.quadraticCurveTo(px, py, px + size, py);
      ctx.quadraticCurveTo(px, py, px, py + size);
      ctx.quadraticCurveTo(px, py, px - size, py);
      ctx.quadraticCurveTo(px, py, px, py - size);
    } else {
      // Loose feathers
      ctx.ellipse(px, py, 2.6, 0.9, angle + age * 4, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawLightning(ctx: Ctx, x: number, top: number) {
  ctx.lineJoin = "round";
  for (const [width, color] of [[3.4, mix(P.yellow, P.yellow, 0, 0.4)], [1.2, P.white]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - 2.5, top + 4);
    ctx.lineTo(x + 1.5, top + 5);
    ctx.lineTo(x - 1.5, top + 10);
    ctx.stroke();
  }
}

export function drawFlight(stage: Stage, flight: Flight, effects: Effect[], clock: number, paused = false) {
  const { ctx, art, width } = stage;
  const birdX = Math.min(width * 0.28, 110);
  const camera = flight.x - birdX;
  const { course, time } = flight;
  const view = { width, height: HEIGHT, camera, time: clock };

  drawSky(ctx, view, HORIZON);
  drawClouds(ctx, art, view);
  drawForest(ctx, art, view, HORIZON);
  drawLake(ctx, art, view, HORIZON, HEIGHT);

  for (const nestX of [0, course.length]) {
    const x = nestX - camera;
    if (x > -40 && x < width + 40) drawPlatform(ctx, art, x, PERCH, HEIGHT);
  }

  for (const [index, obstacle] of course.obstacles.entries()) {
    const x = (obstacle.kind === "gull" ? gullX(obstacle, time) : obstacle.x) - camera;
    if (x < -40 || x > width + 40) continue;
    if (obstacle.kind === "pine") drawPine(ctx, art, x, HEIGHT + 6, HEIGHT + 6 - obstacle.top, index);
    if (obstacle.kind === "storm") {
      if ((clock * 0.9 + index * 0.37) % 1 < 0.16) drawLightning(ctx, x, obstacle.bottom - 6);
      stamp(ctx, art.storm, x - 26, obstacle.bottom - 20);
    }
    if (obstacle.kind === "gull") drawGull(ctx, x, obstacle.y, (clock * 1.7 + index * 0.3) % 1);
  }

  for (const fish of course.fish) {
    const x = fish.x - camera;
    if (x < -30 || x > width + 30) continue;
    const y = fish.caught ? null : fishY(fish, flight.x);
    // Splashes mark where each fish leaves the water and where it falls back.
    drawSplash(ctx, x, (100 - (fish.x - flight.x)) / 55);
    if (y === null) continue;
    const climbing = Math.max(-1, Math.min(1, (fish.x - flight.x) / 60));
    drawFish(ctx, x, y, -climbing * 0.9, clock, true);
  }

  const flicker = !paused && flight.dazed > 0 ? 0.45 + 0.4 * Math.sin(clock * 34) : 1;
  ctx.globalAlpha = flicker;
  if (flight.x === 0 || flight.done) drawPerchedOsprey(ctx, birdX - 1, PERCH, clock);
  else {
    const tilt = Math.max(-0.45, Math.min(0.5, flight.vy / 190));
    // Wings lock upward in a dive and beat harder in a climb.
    const spread = Math.max(0, Math.min(1, (flight.vy - 20) / 45));
    drawFlyingOsprey(ctx, birdX, flight.y, (clock * (flight.vy < -20 ? 2.6 : 1.8)) % 1, spread, tilt);
  }
  ctx.globalAlpha = 1;

  for (const effect of effects) {
    const age = (clock - effect.at) / 0.6;
    if (age >= 0 && age < 1) drawEffect(ctx, { ...effect, x: effect.x - camera }, age);
  }

  // How far to the next nest.
  const bar = Math.min(110, width * 0.32);
  const left = (width - bar) / 2;
  const pill = (color: string | CanvasGradient, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  };
  pill(mix(P.white, P.blue, 0.2), left - 1, 5.5, bar + 2, 5.4);
  pill(P.navy, left, 6.5, bar, 3.4);
  const fill = ctx.createLinearGradient(0, 6.5, 0, 10);
  fill.addColorStop(0, P.sand);
  fill.addColorStop(0.4, P.yellow);
  fill.addColorStop(1, P.orange);
  pill(fill, left, 6.5, Math.max(3.4, bar * Math.min(1, flight.x / course.length)), 3.4);
}

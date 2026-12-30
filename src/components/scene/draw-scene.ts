import { BODY, CLOUD, drawSprite, FISH, PALETTE as P, PERCHED, WING_DOWN, WING_MID, WING_UP } from "./sprites";

export type StopState = "ahead" | "current" | "correct" | "learned";

export const STOP_GAP = 150;
const FIRST_STOP = 74;
const GROUND = 17;

/** Where the bird stands at a stop, in world pixels. */
export const stopX = (index: number) => FIRST_STOP + index * STOP_GAP;

/** The same number every time for the same input, so scenery never jumps around. */
function noise(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

type Ctx = CanvasRenderingContext2D;
export const rect = (ctx: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Hard bands with a dithered seam, the way 16-bit skies faked gradients. */
export function drawSky(ctx: Ctx, w: number, horizon: number) {
  const bands = [P.navy, P.royal, P.blue, P.sand, P.apricot, P.yellow];
  const stops = [0, 0.16, 0.4, 0.66, 0.82, 0.93, 1].map((stop) => Math.round(stop * horizon));
  bands.forEach((color, i) => {
    rect(ctx, color, 0, stops[i]!, w, stops[i + 1]! - stops[i]!);
    if (i === 0) return;
    ctx.fillStyle = color;
    for (let row = 1; row <= 3; row++) {
      for (let x = row % 2; x < w; x += row === 3 ? 4 : 2) ctx.fillRect(x, stops[i]! - row, 1, 1);
    }
  });
}

export function drawSun(ctx: Ctx, x: number, horizon: number) {
  const r = 17;
  for (let dy = -r; dy <= 4; dy++) {
    // Gaps near the bottom, like light on haze.
    if (dy > -8 && (dy + 20) % 4 === 0) continue;
    const half = Math.round(Math.sqrt(r * r - dy * dy));
    rect(ctx, dy < -8 ? P.yellow : P.orange, x - half, horizon - 6 + dy, half * 2, 1);
  }
}

export function drawPine(ctx: Ctx, x: number, base: number, height: number, dark: string, light: string) {
  const tiers = Math.max(3, Math.floor(height / 7));
  rect(ctx, dark, x - 1, base - 5, 2, 5);
  for (let row = 0; row < height - 4; row++) {
    const tier = (row * tiers) / (height - 4);
    const half = Math.floor((tier % 1) * 4 + Math.floor(tier) * 1.3) + 1;
    const y = base - height + row;
    rect(ctx, dark, x - half, y, half * 2, 1);
    if (row % 2 === 0) rect(ctx, light, x + Math.max(0, half - 2), y, Math.min(2, half), 1);
  }
}

export function drawPines(ctx: Ctx, w: number, camera: number, base: number, options: { speed: number; gap: number; min: number; range: number; dark: string; light: string; seed: number }) {
  const { speed, gap, min, range, dark, light, seed } = options;
  const offset = camera * speed;
  for (let i = Math.floor(offset / gap) - 1; i * gap < offset + w + gap; i++) {
    const x = Math.round(i * gap - offset + noise(i + seed) * gap * 0.7);
    drawPine(ctx, x, base, Math.round(min + noise(i * 3 + seed) * range), dark, light);
  }
}

export function drawLake(ctx: Ctx, w: number, top: number, bottom: number, camera: number, sunX: number, time: number) {
  rect(ctx, P.royal, 0, top, w, bottom - top);
  for (let y = top; y < bottom; y++) {
    const depth = y - top;
    const speed = 0.35 + depth * 0.03;
    for (let i = 0; i < w / 14 + 2; i++) {
      const x = (((noise(y * 31 + i) * w * 1.3 - camera * speed + Math.floor(time * 3) * (y % 2 ? 1 : -1)) % (w + 20)) + w + 20) % (w + 20);
      if (noise(y * 7 + i * 13) > 0.6) rect(ctx, P.blue, x - 10, y, 3 + depth / 2, 1);
    }
    // A shimmering path under the sun.
    const sway = Math.round(Math.sin(y * 1.7 + time * 3) * 3);
    if (y % 2 === 0) rect(ctx, P.yellow, sunX - 7 + sway + depth / 3, y, 14 - depth / 2, 1);
  }
}

function drawGround(ctx: Ctx, w: number, h: number, camera: number) {
  const top = h - GROUND;
  rect(ctx, P.umber, 0, top, w, GROUND);
  for (let wx = Math.floor(camera); wx < camera + w; wx++) {
    const x = wx - Math.floor(camera);
    const blade = Math.floor(noise(wx) * 4);
    rect(ctx, P.moss, x, top - blade, 1, blade + 4);
    if (wx % 3 === 0) rect(ctx, P.lime, x, top - blade, 1, 2);
    rect(ctx, P.black, x, top + 4 + (wx % 4 < 2 ? 0 : 1), 1, 1);
    // Sandy soil in chunky layers.
    if ((wx + 5) % 16 < 9) rect(ctx, P.rust, x, top + 8, 1, 2);
    if ((wx + 13) % 22 < 6) rect(ctx, P.bark, x, top + 12, 1, 2);
    if (wx % 29 === 0) rect(ctx, P.peach, x, top + 7 + (wx % 7), 2, 1);
  }
}

export function drawClouds(ctx: Ctx, w: number, h: number, camera: number, time: number) {
  for (let i = 0; i < 5; i++) {
    const span = w + 60;
    const x = (((i * 97 - camera * 0.08 - time * (2 + i * 0.4)) % span) + span) % span;
    drawSprite(ctx, CLOUD, x - 30, 8 + ((i * 11) % Math.round(h * 0.28)));
  }
}

/** A nesting platform like the ones put up for ospreys along the Jersey shore. */
export function drawPlatform(ctx: Ctx, x: number, top: number, ground: number) {
  rect(ctx, P.black, x - 3, top + 6, 6, ground - top - 4);
  rect(ctx, P.bark, x - 2, top + 6, 4, ground - top - 4);
  rect(ctx, P.ochre, x - 2, top + 6, 1, ground - top - 4);
  rect(ctx, P.black, x - 15, top + 3, 30, 5);
  rect(ctx, P.ochre, x - 14, top + 4, 28, 1);
  rect(ctx, P.bark, x - 14, top + 5, 28, 2);
  for (let i = 0; i < 13; i++) {
    const sx = x - 13 + i * 2;
    rect(ctx, i % 3 ? P.umber : P.bark, sx, top + (i % 2), 3, 3 - (i % 2));
    if (i % 4 === 1) rect(ctx, P.ochre, sx, top + 1, 2, 1);
  }
}

function drawNest(ctx: Ctx, x: number, ground: number, state: StopState, time: number) {
  const top = perchY(ground);
  drawPlatform(ctx, x, top, ground);
  if (state === "correct") drawSprite(ctx, FISH, x + 3, top - 5);
  if (state !== "ahead") {
    const wave = Math.floor(time * 4) % 2;
    rect(ctx, P.black, x - 14, top - 17, 1, 20);
    rect(ctx, state === "correct" ? P.yellow : P.white, x - 24, top - 17 + wave, 10, 3);
    rect(ctx, state === "correct" ? P.orange : P.silver, x - 22, top - 14 + wave, 8, 3);
  }
}

export const perchY = (ground: number) => ground - 27;

export type Bird = { x: number; y: number; flying: boolean };

export type Pose = "perched" | "flap" | "swoop";

export function drawBird(ctx: Ctx, x: number, y: number, pose: Pose, time: number) {
  if (pose === "perched") return drawSprite(ctx, PERCHED, x - 8, y - 17);
  const beat = pose === "swoop" ? 0 : Math.floor(time * 9) % 4;
  const top = y - 12;
  if (beat === 0) drawSprite(ctx, WING_UP, x - 14, top - 10);
  drawSprite(ctx, BODY, x - 16, top);
  if (beat === 1 || beat === 3) drawSprite(ctx, WING_MID, x - 14, top);
  if (beat === 2) drawSprite(ctx, WING_DOWN, x - 14, top + 4);
}

export type SceneState = { width: number; height: number; camera: number; time: number; bird: Bird; stops: StopState[] };

export function drawScene(ctx: Ctx, { width: w, height: h, camera, time, bird, stops }: SceneState) {
  const ground = h - GROUND;
  const horizon = ground - Math.round(h * 0.16);
  const sunX = Math.round(w * 0.72);
  drawSky(ctx, w, horizon);
  drawSun(ctx, sunX, horizon);
  drawClouds(ctx, w, h, camera, time);
  drawPines(ctx, w, camera, horizon + 1, { speed: 0.15, gap: 7, min: 9, range: 9, dark: P.royal, light: P.royal, seed: 11 });
  rect(ctx, P.royal, 0, horizon - 5, w, 5);
  drawLake(ctx, w, horizon, ground, camera, sunX, time);
  drawPines(ctx, w, camera, ground, { speed: 0.55, gap: 34, min: 24, range: h * 0.24, dark: P.navy, light: P.royal, seed: 3 });
  drawGround(ctx, w, h, camera);
  stops.forEach((state, index) => {
    const x = Math.round(stopX(index) - camera);
    if (x > -40 && x < w + 40) drawNest(ctx, x, ground, state, time);
  });
  drawBird(ctx, bird.x - camera, bird.y, bird.flying ? "flap" : "perched", time);
}

export const groundY = (height: number) => height - GROUND;

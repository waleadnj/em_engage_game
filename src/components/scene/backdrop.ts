import { drawPine, noise, stamp, tile, type Art, type Ctx } from "./art";
import { mix, PALETTE as P } from "./palette";

/** The sky, forest and lake behind every scene. */
export type View = { width: number; height: number; camera: number; time: number };

export const sunAt = (width: number) => width * 0.72;

export function drawSky(ctx: Ctx, { width }: View, horizon: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, P.navy);
  sky.addColorStop(0.26, P.royal);
  sky.addColorStop(0.56, P.blue);
  sky.addColorStop(0.78, P.sand);
  sky.addColorStop(0.92, P.apricot);
  sky.addColorStop(1, P.yellow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 1);

  const x = sunAt(width);
  const y = horizon - 7;
  // Light adds up around the sun instead of covering what's behind it.
  ctx.globalCompositeOperation = "screen";
  // Kept low in the sky: orange light over the deep blue up top would turn gray.
  const reach = Math.min(64, horizon * 0.72);
  const glow = ctx.createRadialGradient(x, y, 4, x, y, reach);
  glow.addColorStop(0, mix(P.yellow, P.white, 0.35, 0.9));
  glow.addColorStop(0.3, mix(P.apricot, P.yellow, 0.6, 0.4));
  glow.addColorStop(0.65, mix(P.sand, P.white, 0.3, 0.12));
  glow.addColorStop(1, mix(P.sand, P.white, 0.3, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, horizon + 1);
  ctx.globalCompositeOperation = "source-over";
  const disc = ctx.createRadialGradient(x, y, 1, x, y, 14);
  disc.addColorStop(0, "#fff6d6");
  disc.addColorStop(0.5, mix(P.white, P.yellow, 0.7));
  disc.addColorStop(0.92, mix(P.yellow, P.orange, 0.35));
  disc.addColorStop(1, mix(P.yellow, P.orange, 0.35, 0));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();
}

export function drawClouds(ctx: Ctx, art: Art, { width, height, camera, time }: View) {
  for (let i = 0; i < 6; i++) {
    const depth = 0.55 + noise(i * 3) * 0.6;
    const span = width + 90;
    const x = (((i * 83 - camera * 0.06 * depth - time * (1.2 + depth)) % span) + span) % span;
    ctx.globalAlpha = 0.6 + depth * 0.3;
    stamp(ctx, art.clouds[i % 3]!, x - 80, height * (0.02 + noise(i * 7) * 0.24), depth);
  }
  ctx.globalAlpha = 1;
}

export function drawForest(ctx: Ctx, art: Art, { width, camera }: View, horizon: number) {
  tile(ctx, art.farForest, width, camera * 0.05, horizon - 15);
  tile(ctx, art.nearForest, width, camera * 0.12 + 90, horizon - 19);
  const haze = ctx.createLinearGradient(0, horizon - 11, 0, horizon + 2);
  haze.addColorStop(0, mix(P.sand, P.sand, 0, 0));
  haze.addColorStop(1, mix(P.sand, P.white, 0.2, 0.5));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 11, width, 13);
}

export function drawLake(ctx: Ctx, art: Art, { width, camera, time }: View, top: number, bottom: number) {
  const depth = bottom - top;
  const water = ctx.createLinearGradient(0, top, 0, bottom);
  water.addColorStop(0, mix(P.sand, P.white, 0.25));
  water.addColorStop(0.07, mix(P.blue, P.white, 0.25));
  water.addColorStop(0.22, mix(P.blue, P.royal, 0.4));
  water.addColorStop(0.5, P.royal);
  water.addColorStop(1, mix(P.navy, P.royal, 0.25));
  ctx.fillStyle = water;
  ctx.fillRect(0, top, width, depth);

  // The forest, upside down and faint.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, width, depth);
  ctx.clip();
  ctx.translate(0, top);
  ctx.scale(1, -0.8);
  ctx.globalAlpha = 0.38;
  tile(ctx, art.nearForest, width, camera * 0.12 + 90, -21);
  ctx.restore();

  // Ripples slide past faster the closer they are.
  for (let i = 0; i < 95; i++) {
    const near = noise(i * 3) ** 1.4;
    const y = top + 2 + near * (depth - 3);
    const span = width + 50;
    const x = (((noise(i * 5) * span - camera * (0.16 + near * 0.6) + Math.sin(time * 0.8 + i) * 3) % span) + span) % span;
    const length = 4 + near * 17;
    ctx.fillStyle = mix(P.blue, P.white, noise(i) * 0.7, 0.14 + 0.26 * (0.5 + 0.5 * Math.sin(time * 1.7 + i * 2)));
    ctx.beginPath();
    ctx.ellipse(x - 25, y, length, 0.3 + near * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The sun's path on the water.
  const x = sunAt(width);
  for (let i = 0; i < 26; i++) {
    const near = i / 26;
    const y = top + 1 + near * depth;
    const glint = 0.5 + 0.5 * Math.sin(time * 3 + i * 2.4);
    ctx.fillStyle = mix(P.yellow, P.apricot, near * 0.8, (0.75 - near * 0.5) * (0.45 + glint * 0.55));
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(i * 1.9 + time * 1.3) * (1.5 + near * 5), y, 4 + near * 9 + glint * 4, 0.45 + near * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A row of large pines between the lake and the viewer. */
export function drawPineRow(ctx: Ctx, art: Art, { width, camera }: View, base: number, options: { speed: number; gap: number; min: number; range: number; seed: number; alpha: number }) {
  const { speed, gap, min, range, seed, alpha } = options;
  const offset = camera * speed;
  ctx.globalAlpha = alpha;
  for (let i = Math.floor(offset / gap) - 1; i * gap < offset + width + gap; i++) {
    const x = i * gap - offset + noise(i + seed) * gap * 0.7;
    drawPine(ctx, art, x, base, min + noise(i * 3 + seed) * range, i + seed);
  }
  ctx.globalAlpha = 1;
}

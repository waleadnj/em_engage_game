import { drawFish, drawFlyingOsprey, drawPerchedOsprey, NEST_DECK, stamp, tile, type Art, type Ctx } from "./art";
import { drawClouds, drawForest, drawLake, drawPineRow, drawSky, type View } from "./backdrop";
import { mix, PALETTE as P } from "./palette";

export type StopState = "ahead" | "current" | "correct" | "learned";

export const STOP_GAP = 150;
const FIRST_STOP = 74;
const GROUND = 17;

/** Where the bird stands at a stop, in scene units. */
export const stopX = (index: number) => FIRST_STOP + index * STOP_GAP;
export const groundY = (height: number) => height - GROUND;
export const perchY = (ground: number) => ground - 27;

/** A nesting platform. `top` is where the osprey's feet go. */
export function drawPlatform(ctx: Ctx, art: Art, x: number, top: number, bottom: number) {
  const post = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
  post.addColorStop(0, P.umber);
  post.addColorStop(0.65, P.bark);
  post.addColorStop(1, mix(P.bark, P.peach, 0.6));
  ctx.fillStyle = post;
  ctx.fillRect(x - 1.8, top + 6, 3.6, bottom - top - 6);
  stamp(ctx, art.nest, x - art.nest.width / 2, top - NEST_DECK);
}

function drawFlag(ctx: Ctx, x: number, top: number, correct: boolean, time: number) {
  ctx.fillStyle = mix(P.silver, P.white, 0.4);
  ctx.fillRect(x - 0.5, top, 1, 21);
  const [light, dark] = correct ? [P.yellow, P.orange] : [P.white, P.silver];
  const cloth = ctx.createLinearGradient(x - 12, 0, x, 0);
  for (let i = 0; i <= 4; i++) cloth.addColorStop(i / 4, mix(light, dark, 0.5 + 0.5 * Math.sin(i * 2 - time * 6)));
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(x - 0.5, top + 0.5);
  for (let i = 0; i <= 6; i++) ctx.lineTo(x - 0.5 - i * 2, top + 0.5 + Math.sin(i * 0.9 - time * 6) * i * 0.24 + i * 0.35);
  for (let i = 6; i >= 0; i--) ctx.lineTo(x - 0.5 - i * 2, top + 7.5 + Math.sin(i * 0.9 - time * 6) * i * 0.24 - i * 0.35);
  ctx.fill();
}

export type Bird = { x: number; y: number; flying: boolean; tilt?: number };
export type SceneState = View & { bird: Bird; stops: StopState[] };

export function drawScene(ctx: Ctx, art: Art, { bird, stops, ...view }: SceneState) {
  const { width, height, camera, time } = view;
  const ground = groundY(height);
  const horizon = ground - Math.round(height * 0.17);
  drawSky(ctx, view, horizon);
  drawClouds(ctx, art, view);
  drawForest(ctx, art, view, horizon);
  drawLake(ctx, art, view, horizon, ground + 4);
  drawPineRow(ctx, art, view, ground + 1, { speed: 0.38, gap: 27, min: 20, range: height * 0.13, seed: 41, alpha: 0.72 });
  drawPineRow(ctx, art, view, ground + 3, { speed: 0.62, gap: 62, min: 34, range: height * 0.24, seed: 3, alpha: 1 });
  tile(ctx, art.bank, width, camera, ground - 5);
  stops.forEach((state, index) => {
    const x = stopX(index) - camera;
    if (x < -40 || x > width + 40) return;
    const top = perchY(ground);
    if (state === "correct" || state === "learned") drawFlag(ctx, x - 13, top - 16, state === "correct", time);
    drawPlatform(ctx, art, x, top, ground + 2);
    if (state === "correct") drawFish(ctx, x + 9, top - 1.5, 0.12, 0, true);
  });
  const x = bird.x - camera;
  if (bird.flying) drawFlyingOsprey(ctx, x, bird.y - 8, (time * 1.9) % 1, 0, bird.tilt ?? 0);
  else drawPerchedOsprey(ctx, x - 1, bird.y, time);
}

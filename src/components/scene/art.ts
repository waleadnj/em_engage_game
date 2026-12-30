import { mix, PALETTE as P } from "./palette";

/**
 * Original artwork, painted in code. The osprey is drawn from the living bird, not from
 * Stockton's logo, "S" symbol or athletics marks, which must never be redrawn.
 *
 * Everything is measured in scene units. Pieces that never change are painted once and reused.
 */

export type Ctx = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];
export type Picture = { image: HTMLCanvasElement; width: number; height: number };

/** The same number every time for the same input, so scenery never jumps around. */
export function noise(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function picture(width: number, height: number, density: number, paint: (ctx: Ctx) => void): Picture {
  const image = document.createElement("canvas");
  image.width = Math.ceil(width * density);
  image.height = Math.ceil(height * density);
  const ctx = image.getContext("2d")!;
  ctx.scale(density, density);
  paint(ctx);
  return { image, width, height };
}

/** Repeats a picture across the scene. Whole canvas pixels only, or hairline gaps show between copies. */
export function tile(ctx: Ctx, strip: Picture, sceneWidth: number, offset: number, y: number) {
  const density = strip.image.width / strip.width;
  const start = -(((offset % strip.width) + strip.width) % strip.width);
  for (let x = Math.round(start * density) / density; x < sceneWidth; x += strip.width) stamp(ctx, strip, x, y);
}

export function stamp(ctx: Ctx, { image, width, height }: Picture, x: number, y: number, size = 1) {
  ctx.drawImage(image, x, y, width * size, height * size);
}

function gradient(ctx: Ctx, from: Point, to: Point, stops: [number, string][]) {
  const fill = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  return fill;
}

function shape(ctx: Ctx, fill: string | CanvasGradient, draw: () => void) {
  ctx.beginPath();
  draw();
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------- Scenery ----------

const EVERGREEN = mix(P.navy, P.moss, 0.24);
const EVERGREEN_LIT = mix(P.navy, P.moss, 0.66);

/** A pine lit from the right by the low sun. Its tip is at the top middle of the picture. */
function paintPine(ctx: Ctx, width: number, height: number, seed: number) {
  const middle = width / 2;
  shape(ctx, gradient(ctx, [middle - 2, 0], [middle + 2, 0], [[0, P.umber], [1, P.rust]]), () =>
    ctx.rect(middle - height * 0.016, height * 0.8, height * 0.032, height * 0.2),
  );
  const tiers = 9;
  for (let i = tiers; i >= 1; i--) {
    const depth = i / tiers;
    const bottom = height * 0.92 * depth;
    const top = bottom - height * 0.24;
    const half = width * 0.48 * (0.1 + 0.9 * depth) * (0.88 + noise(seed + i) * 0.2);
    const fill = gradient(ctx, [middle - half, 0], [middle + half, 0], [
      [0, mix(P.navy, P.moss, 0.1)],
      [0.55, EVERGREEN],
      [1, EVERGREEN_LIT],
    ]);
    const teeth = 9;
    shape(ctx, fill, () => {
      ctx.moveTo(middle, Math.max(0, top));
      ctx.quadraticCurveTo(middle + half * 0.35, bottom - height * 0.07, middle + half, bottom);
      for (let tooth = 1; tooth < teeth; tooth++) {
        const x = middle + half - (2 * half * tooth) / teeth;
        const sag = Math.sin((tooth / teeth) * Math.PI) * height * 0.025;
        ctx.lineTo(x + half / teeth, bottom + sag - height * 0.028);
        ctx.lineTo(x, bottom + sag + noise(seed * 3 + tooth + i) * height * 0.014);
      }
      ctx.lineTo(middle - half, bottom);
      ctx.quadraticCurveTo(middle - half * 0.35, bottom - height * 0.07, middle, Math.max(0, top));
    });
    // Sunlight catching the ends of the boughs.
    ctx.strokeStyle = mix(P.moss, P.yellow, 0.5, 0.75);
    ctx.lineWidth = height * 0.009;
    ctx.beginPath();
    ctx.moveTo(middle + half * 0.45, bottom - height * 0.052);
    ctx.quadraticCurveTo(middle + half * 0.75, bottom - height * 0.022, middle + half * 0.98, bottom - height * 0.002);
    ctx.stroke();
  }
}

/** A strip of distant forest that repeats seamlessly. */
function paintTreeline(ctx: Ctx, width: number, height: number, seed: number, top: string, bottom: string) {
  const fill = gradient(ctx, [0, 0], [0, height], [[0, top], [1, bottom]]);
  shape(ctx, fill, () => ctx.rect(0, height * 0.72, width, height * 0.28));
  for (let i = 0; i * 3.4 < width; i++) {
    const x = i * 3.4 + noise(seed + i) * 3;
    const tall = height * (0.5 + noise(seed * 7 + i) * 0.42);
    for (const at of [x, x - width]) {
      shape(ctx, fill, () => {
        ctx.moveTo(at, height - tall);
        ctx.quadraticCurveTo(at + 1.4, height - tall * 0.45, at + tall * 0.34 + 1, height);
        ctx.lineTo(at - tall * 0.34 - 1, height);
        ctx.quadraticCurveTo(at - 1.4, height - tall * 0.45, at, height - tall);
      });
    }
  }
}

type CloudColors = { light: string; body: string; under: string };

/** Overlapping puffs: a solid shape first, then soft highlights on top so no edges show inside. */
function paintCloud(ctx: Ctx, width: number, height: number, seed: number, { light, body, under }: CloudColors) {
  const puffs = Array.from({ length: 12 }, (_, i) => {
    const along = (i + 0.5) / 12;
    const swell = Math.sin(along * Math.PI);
    return {
      radius: height * (0.13 + swell * 0.17 + noise(seed + i) * 0.1),
      x: width * 0.12 + along * width * 0.76,
      y: height * 0.7 - swell * height * (0.1 + noise(seed * 5 + i) * 0.24),
    };
  });
  shape(ctx, gradient(ctx, [0, height * 0.15], [0, height * 0.95], [[0, body], [0.55, body], [1, under]]), () => {
    for (const { x, y, radius } of puffs) {
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
  });
  ctx.globalCompositeOperation = "source-atop";
  for (const { x, y, radius } of puffs) {
    const [cx, cy] = [x + radius * 0.2, y - radius * 0.35];
    const shine = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.95);
    shine.addColorStop(0, mix(light, light, 0, 0.9));
    shine.addColorStop(1, mix(light, light, 0, 0));
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, width, height);
  }
  // Fades out underneath instead of ending in a hard edge.
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = gradient(ctx, [0, height * 0.72], [0, height], [[0, "rgb(0 0 0 / 0)"], [1, "#000"]]);
  ctx.fillRect(0, 0, width, height);
}

/** The bank in front of the lake: grass, then sandy soil. Repeats seamlessly. */
function paintBank(ctx: Ctx, width: number, height: number) {
  const turf = 5;
  shape(ctx, gradient(ctx, [0, turf], [0, height], [[0, P.rust], [0.25, P.umber], [1, mix(P.umber, P.black, 0.5)]]), () =>
    ctx.rect(0, turf, width, height - turf),
  );
  for (let i = 0; i < 46; i++) {
    const x = 4 + noise(i * 3) * (width - 8);
    const y = turf + 5 + noise(i * 5) * (height - turf - 6);
    const size = 0.7 + noise(i * 7) * 1.5;
    shape(ctx, mix(P.peach, P.umber, 0.25 + noise(i) * 0.6), () => ctx.ellipse(x, y, size * 1.5, size, 0, 0, Math.PI * 2));
  }
  shape(ctx, gradient(ctx, [0, turf - 2], [0, turf + 5], [[0, P.moss], [0.5, EVERGREEN_LIT], [1, EVERGREEN]]), () => {
    ctx.moveTo(0, turf);
    ctx.lineTo(width, turf);
    // Same depth at both ends, so copies join up.
    for (let x = width; x >= 0; x -= 4) ctx.lineTo(x, turf + 3 + noise(x % width) * 2.5);
  });
  for (let i = 0; i < width * 1.7; i++) {
    const x = noise(i * 11) * width;
    const tall = 2 + noise(i * 13) * 4;
    ctx.strokeStyle = [EVERGREEN_LIT, P.moss, P.lime, mix(P.moss, P.yellow, 0.5)][i % 4]!;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(x, turf + 1.5);
    ctx.quadraticCurveTo(x + 0.4, turf - tall * 0.5, x + noise(i) * 2.6 - 0.6, turf + 1 - tall);
    ctx.stroke();
  }
}

/** The top of an osprey nesting platform, like the ones put up along the Jersey shore. */
function paintNest(ctx: Ctx, width: number) {
  const middle = width / 2;
  const deck = 10;
  shape(ctx, gradient(ctx, [0, deck], [0, deck + 4], [[0, P.peach], [0.3, P.bark], [1, P.umber]]), () => ctx.roundRect(middle - 15, deck, 30, 3.6, 0.8));
  ctx.strokeStyle = P.umber;
  ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(middle + side * 11, deck + 3.4);
    ctx.lineTo(middle + side * 1.5, deck + 11);
    ctx.stroke();
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 95; i++) {
    const x = middle + (noise(i) - 0.5) * 25;
    const heap = (1 - Math.abs(x - middle) / 15) * 5.5;
    const y = deck - noise(i * 3) * heap;
    const tilt = (noise(i * 5) - 0.5) * 0.9;
    const reach = 2 + noise(i * 7) * 3;
    ctx.strokeStyle = [P.umber, P.bark, P.rust, mix(P.bark, P.peach, 0.55)][i % 4]!;
    ctx.lineWidth = 0.5 + noise(i * 9) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(tilt) * reach, y - Math.sin(tilt) * reach);
    ctx.lineTo(x + Math.cos(tilt) * reach, y + Math.sin(tilt) * reach);
    ctx.stroke();
  }
}

const TREELINE = 320;
const BANK = 320;
export const NEST_DECK = 6;

export type Art = ReturnType<typeof makeArt>;

/** Paints the reusable pieces at the screen's own resolution. */
export function makeArt(density: number) {
  const cloud = { light: P.white, body: mix(P.blue, P.white, 0.62), under: mix(P.apricot, P.peach, 0.5) };
  const storm = { light: "#9aa1ad", body: "#565d69", under: mix(P.navy, P.black, 0.35) };
  return {
    // Painted large and scaled down, so big trees stay sharp.
    pines: [1, 2, 3, 4].map((seed) => picture(56, 100, density, (ctx) => paintPine(ctx, 56, 100, seed * 17))),
    farForest: picture(TREELINE, 15, density, (ctx) => paintTreeline(ctx, TREELINE, 15, 5, mix(P.royal, P.peach, 0.5), mix(P.blue, P.apricot, 0.6))),
    nearForest: picture(TREELINE, 21, density, (ctx) => paintTreeline(ctx, TREELINE, 21, 23, mix(P.navy, P.royal, 0.55), mix(P.royal, P.peach, 0.28))),
    clouds: [1, 2, 3].map((seed) => picture(66, 24, density, (ctx) => paintCloud(ctx, 66, 24, seed * 31, cloud))),
    storm: picture(52, 24, density, (ctx) => paintCloud(ctx, 52, 24, 77, storm)),
    bank: picture(BANK, 26, density, (ctx) => paintBank(ctx, BANK, 26)),
    nest: picture(40, 22, density, (ctx) => paintNest(ctx, 40)),
  };
}

export function drawPine(ctx: Ctx, art: Art, x: number, base: number, height: number, variant: number) {
  const pine = art.pines[Math.floor(noise(variant) * art.pines.length)]!;
  const size = height / pine.height;
  stamp(ctx, pine, x - (pine.width * size) / 2, base - height, size);
}

// ---------- Animals ----------

const FEATHER_DARK = mix(P.umber, P.black, 0.45);
const FEATHER = mix(P.umber, P.black, 0.12);
const FEATHER_LIGHT = mix(P.bark, P.peach, 0.32);

/** One wing: feathers fanned along a bent arm, then softer coverts over the top. */
function drawWing(ctx: Ctx, shoulder: Point, lift: number, trail: number, far: boolean) {
  const wrist: Point = [shoulder[0] + 3.5, shoulder[1] - lift * 10];
  const tip: Point = [wrist[0] - 8, wrist[1] - trail * 12];
  const feathers = 15;
  ctx.lineCap = "round";
  for (let i = 0; i <= feathers; i++) {
    const along = i / feathers;
    const outer = along > 0.42;
    const part = outer ? (along - 0.42) / 0.58 : along / 0.42;
    const [from, to] = outer ? [wrist, tip] : [shoulder, wrist];
    const x = from[0] + (to[0] - from[0]) * part;
    const y = from[1] + (to[1] - from[1]) * part;
    // Inner feathers point back along the body; outer ones spread toward the tip.
    const length = 8.5 + (outer ? 2.5 * (1 - part) : 1.5);
    const spread = outer ? -trail * 5 * part : lift * 1.6;
    ctx.strokeStyle = far ? mix(P.umber, P.black, 0.55) : i % 2 ? FEATHER : FEATHER_DARK;
    ctx.lineWidth = 2.3 - along * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - length * 0.5, y + spread * 0.4 + 0.6, x - length, y + spread + 1.4);
    ctx.stroke();
  }
  ctx.strokeStyle = far ? FEATHER_DARK : mix(P.umber, P.rust, 0.4);
  ctx.lineWidth = 3.4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(shoulder[0] - 1, shoulder[1]);
  ctx.quadraticCurveTo(wrist[0] + 1, wrist[1] + lift * 2, wrist[0] - 0.5, wrist[1]);
  ctx.lineTo(tip[0] + 2, tip[1] + trail * 2.5);
  ctx.stroke();
  if (far) return;
  // Light along the leading edge.
  ctx.strokeStyle = FEATHER_LIGHT;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(shoulder[0] + 1, shoulder[1] - lift);
  ctx.quadraticCurveTo(wrist[0] + 1.6, wrist[1] + lift * 2, wrist[0] + 0.4, wrist[1] - 0.6);
  ctx.lineTo(tip[0] + 2.4, tip[1] + trail * 2.2);
  ctx.stroke();
}

/** The head faces right, with its center at the origin. */
function drawHead(ctx: Ctx) {
  shape(ctx, gradient(ctx, [0, -4], [0, 4], [[0, P.white], [0.6, P.white], [1, mix(P.blue, P.white, 0.6)]]), () => ctx.ellipse(0, 0, 4.4, 3.7, 0.08, 0, Math.PI * 2));
  // The dark stripe through the eye that marks an osprey.
  shape(ctx, FEATHER_DARK, () => {
    ctx.moveTo(3.6, -1.2);
    ctx.quadraticCurveTo(0, -1.9, -4.6, 0.4);
    ctx.quadraticCurveTo(-5.4, 1.8, -4.8, 2.4);
    ctx.quadraticCurveTo(-1, 0.4, 3.8, 0.5);
  });
  shape(ctx, gradient(ctx, [3, -1], [7, 3], [[0, P.silver], [0.4, "#33373c"], [1, P.black]]), () => {
    ctx.moveTo(3.5, -1.3);
    ctx.quadraticCurveTo(7.2, -1.2, 6.8, 2.6);
    ctx.quadraticCurveTo(5.6, 1, 3.6, 1.2);
  });
  shape(ctx, P.yellow, () => ctx.arc(1.7, -0.6, 1.05, 0, Math.PI * 2));
  shape(ctx, P.black, () => ctx.arc(1.95, -0.6, 0.55, 0, Math.PI * 2));
}

/**
 * An osprey in flight, centered on its body.
 * `beat` runs from 0 to 1 through one wingbeat, `spread` holds the wings up for a dive, and `tilt` leans it.
 */
export function drawFlyingOsprey(ctx: Ctx, x: number, y: number, beat: number, spread: number, tilt: number) {
  const angle = beat * Math.PI * 2;
  const lift = Math.cos(angle) * (1 - spread) * 0.95 + spread * 0.75 + 0.12;
  // The outer wing follows the inner one a moment later, which is what makes it look alive.
  const trail = Math.cos(angle - 0.75) * (1 - spread) + spread * 0.95;
  ctx.save();
  ctx.translate(x, y - lift * 0.9);
  ctx.rotate(tilt);
  drawWing(ctx, [2.6, -1.8], lift * 0.92, trail * 0.9, true);

  // Tail
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 ? P.bark : mix(P.peach, P.bark, 0.35);
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 0.2);
    ctx.lineTo(-16.5, -1.8 + i * 1.15);
    ctx.stroke();
  }
  // Body: white below, brown back.
  shape(ctx, gradient(ctx, [0, -4], [0, 5], [[0, P.white], [0.55, P.white], [1, mix(P.blue, P.navy, 0.15)]]), () => {
    ctx.moveTo(-11, -0.4);
    ctx.bezierCurveTo(-5, -4.8, 5, -4.8, 11, -1.8);
    ctx.bezierCurveTo(8, 3.4, -2, 5.6, -11, 1.4);
  });
  shape(ctx, gradient(ctx, [0, -5], [0, 0], [[0, mix(P.umber, P.rust, 0.5)], [1, FEATHER_DARK]]), () => {
    ctx.moveTo(-12, -0.6);
    ctx.bezierCurveTo(-5, -5.2, 4, -5, 8.4, -3.4);
    ctx.bezierCurveTo(4, -1.4, -4, -1.2, -12, 0.8);
  });
  ctx.save();
  ctx.translate(12, -2.4);
  drawHead(ctx);
  ctx.restore();
  drawWing(ctx, [1.6, -1.6], lift, trail, false);
  ctx.restore();
}

/** An osprey at rest. The point given is under its feet. `time` lets it breathe and look about. */
export function drawPerchedOsprey(ctx: Ctx, x: number, y: number, time: number) {
  const breath = Math.sin(time * 2) * 0.18;
  ctx.save();
  ctx.translate(x, y);
  // Tail, legs and feet
  shape(ctx, gradient(ctx, [-8, -4], [-4, 3], [[0, FEATHER], [1, P.bark]]), () => {
    ctx.moveTo(-3.5, -5);
    ctx.lineTo(-9, 2.6);
    ctx.lineTo(-5.6, 3);
    ctx.lineTo(-0.8, -3);
  });
  ctx.lineCap = "round";
  for (const foot of [0.2, 3]) {
    ctx.strokeStyle = P.white;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(foot, -4);
    ctx.lineTo(foot, -1.8);
    ctx.stroke();
    ctx.strokeStyle = P.ochre;
    ctx.lineWidth = 0.9;
    for (const toe of [-1.3, 0.2, 1.7]) {
      ctx.beginPath();
      ctx.moveTo(foot, -1.6);
      ctx.lineTo(foot + toe, 0);
      ctx.stroke();
    }
  }
  // Chest
  shape(ctx, gradient(ctx, [-4, 0], [6, 0], [[0, mix(P.blue, P.white, 0.45)], [0.45, P.white], [1, P.white]]), () => {
    ctx.moveTo(-1.5, -16);
    ctx.bezierCurveTo(6.5 + breath, -14, 7 + breath, -6, 2.6, -2.6);
    ctx.bezierCurveTo(-1, -2, -4, -4, -4, -9);
  });
  // Folded wing, feather over feather
  for (let i = 0; i < 9; i++) {
    const down = i / 8;
    ctx.strokeStyle = i % 2 ? FEATHER : mix(P.umber, P.rust, 0.35);
    ctx.lineWidth = 3.2 - down * 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.6 + down * 1.4, -14 + down * 4.5);
    ctx.quadraticCurveTo(-5.6 + down * 2, -8 + down * 2, -6.6 + down * 0.8, 0.4 - (1 - down) * 5.5);
    ctx.stroke();
  }
  ctx.strokeStyle = FEATHER_LIGHT;
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-3.4 + i, -11.5 + i * 2.2);
    ctx.quadraticCurveTo(-5 + i, -8.5 + i * 2, -5.6 + i * 0.7, -5.6 + i * 2);
    ctx.stroke();
  }
  ctx.translate(1.6, -17.4 + breath);
  ctx.rotate(Math.sin(time * 0.7) > 0.6 ? 0.18 : 0);
  drawHead(ctx);
  ctx.restore();
}

/** A fish facing right, tilted by `lean`. */
export function drawFish(ctx: Ctx, x: number, y: number, lean: number, time: number, golden: boolean) {
  const [top, side, belly] = golden ? [P.orange, P.yellow, P.sand] : [P.navy, P.blue, P.white];
  const wag = Math.sin(time * 16) * 1.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  shape(ctx, gradient(ctx, [-8, 0], [-3, 0], [[0, top], [1, side]]), () => {
    ctx.moveTo(-3.6, 0);
    ctx.quadraticCurveTo(-6, -1 + wag, -8, -3.4 + wag);
    ctx.quadraticCurveTo(-6.6, wag, -8, 3.4 + wag);
    ctx.quadraticCurveTo(-6, 1 + wag, -3.6, 0);
  });
  shape(ctx, top, () => {
    ctx.moveTo(-1.5, -2.6);
    ctx.quadraticCurveTo(-0.5, -5, 2.4, -2.6);
  });
  shape(ctx, gradient(ctx, [0, -3.4], [0, 3.4], [[0, top], [0.35, side], [0.75, belly], [1, side]]), () => {
    ctx.moveTo(6.4, 0);
    ctx.bezierCurveTo(4, -4.2, -2.5, -3.8, -4.6, 0);
    ctx.bezierCurveTo(-2.5, 3.8, 4, 4.2, 6.4, 0);
  });
  ctx.strokeStyle = mix(P.white, side, 0.2, 0.85);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-1.6, -1.7);
  ctx.quadraticCurveTo(1.4, -2.7, 3.8, -1.6);
  ctx.stroke();
  shape(ctx, P.white, () => ctx.arc(4, -0.7, 0.95, 0, Math.PI * 2));
  shape(ctx, P.black, () => ctx.arc(4.2, -0.7, 0.55, 0, Math.PI * 2));
  ctx.restore();
}

/** A gull flying toward the left. */
export function drawGull(ctx: Ctx, x: number, y: number, beat: number) {
  const lift = Math.cos(beat * Math.PI * 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  const wing = (color: string, size: number) => {
    shape(ctx, color, () => {
      ctx.moveTo(-2.5, -1);
      ctx.quadraticCurveTo(-2, -lift * 7 * size, 4, -lift * 10 * size - 1);
      ctx.quadraticCurveTo(8, -lift * 11 * size, 11, -lift * 8 * size);
      ctx.quadraticCurveTo(6, -lift * 5 * size, 4, 0.6);
    });
    shape(ctx, "#33373c", () => {
      ctx.moveTo(7.4, -lift * 10.4 * size);
      ctx.lineTo(11.4, -lift * 8 * size);
      ctx.lineTo(8, -lift * 7 * size);
    });
  };
  wing(mix(P.silver, P.navy, 0.3), 0.85);
  shape(ctx, gradient(ctx, [0, -3], [0, 3], [[0, P.white], [0.5, P.white], [1, mix(P.blue, P.white, 0.4)]]), () => {
    ctx.moveTo(-9, -1.2);
    ctx.bezierCurveTo(-7, -4, -3, -3.4, 4, -1.6);
    ctx.lineTo(10, -1);
    ctx.lineTo(9.6, 0.8);
    ctx.bezierCurveTo(3, 3.4, -5, 3.2, -9, -1.2);
  });
  shape(ctx, P.yellow, () => {
    ctx.moveTo(-8.6, -1.9);
    ctx.lineTo(-11.8, -0.6);
    ctx.lineTo(-8.4, -0.3);
  });
  shape(ctx, P.black, () => ctx.arc(-6.8, -1.8, 0.55, 0, Math.PI * 2));
  wing(mix(P.silver, P.white, 0.25), 1);
  ctx.restore();
}

/** The osprey seen from above, for flying over a map. `heading` is in radians, with 0 facing right. */
export function drawOspreyFromAbove(ctx: Ctx, x: number, y: number, heading: number, beat: number) {
  const stretch = 0.8 + 0.2 * Math.cos(beat * Math.PI * 2);
  const outline = (grow: number) => {
    for (const side of [-1, 1]) {
      const reach = (n: number) => side * n * stretch;
      ctx.beginPath();
      ctx.moveTo(7, reach(3));
      ctx.quadraticCurveTo(12, reach(14), 7, reach(22));
      ctx.quadraticCurveTo(2, reach(34), -5 - grow, reach(41 + grow));
      for (let i = 0; i < 6; i++) ctx.lineTo(-9 - (i % 2) * 2.5 - grow, reach(37 - i * 4.6));
      ctx.quadraticCurveTo(-9, reach(9), -7, reach(3));
      ctx.closePath();
      ctx.fill();
    }
  };
  ctx.save();
  // Its shadow on the ground, off to the side away from the sun
  ctx.translate(x - 20, y + 26);
  ctx.rotate(heading);
  ctx.fillStyle = "rgb(0 20 45 / 0.28)";
  outline(0);
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  // A pale rim keeps it visible over dark trees.
  ctx.fillStyle = mix(P.peach, P.white, 0.4);
  outline(1.4);
  ctx.fillStyle = gradient(ctx, [9, 0], [-11, 0], [[0, mix(P.umber, P.rust, 0.6)], [0.45, FEATHER], [1, FEATHER_DARK]]);
  outline(0);
  ctx.strokeStyle = FEATHER_LIGHT;
  ctx.lineWidth = 0.9;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const out = side * (9 + i * 4) * stretch;
      ctx.beginPath();
      ctx.moveTo(3 - i * 0.7, out);
      ctx.lineTo(-7 - i * 0.2, out + side * 1.5);
      ctx.stroke();
    }
  }
  // Fanned tail
  for (let i = -2; i <= 2; i++) {
    ctx.strokeStyle = i % 2 ? P.bark : mix(P.peach, P.bark, 0.4);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, i * 0.8);
    ctx.lineTo(-22, i * 3);
    ctx.stroke();
  }
  shape(ctx, gradient(ctx, [0, -5], [0, 5], [[0, mix(P.umber, P.rust, 0.7)], [1, FEATHER_DARK]]), () => ctx.ellipse(-1, 0, 13, 5, 0, 0, Math.PI * 2));
  shape(ctx, P.white, () => ctx.ellipse(14, 0, 6, 4.2, 0, 0, Math.PI * 2));
  for (const side of [-1, 1]) shape(ctx, FEATHER_DARK, () => ctx.ellipse(13.5, side * 2.9, 5, 1.2, side * -0.12, 0, Math.PI * 2));
  shape(ctx, P.black, () => {
    ctx.moveTo(19, -1.6);
    ctx.lineTo(24.5, 0);
    ctx.lineTo(19, 1.6);
  });
  ctx.restore();
}

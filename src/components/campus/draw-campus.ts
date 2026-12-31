import { drawOspreyFromAbove, noise, type Ctx } from "@/components/scene/art";
import { mix, PALETTE as P } from "@/components/scene/palette";
import type { CampusMap } from "@/content/campus-maps";
import type { Place } from "@/lib/place-content";
import { distance, viewFor, type Flyer } from "./campus-flight";

/** Mist is kept small and stretched, which also keeps it soft. */
const MIST_SCALE = 0.4;
const CLEARING = 175;

export type Mist = { canvas: HTMLCanvasElement; ctx: Ctx };

export function makeMist({ width, height }: CampusMap): Mist {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * MIST_SCALE);
  canvas.height = Math.ceil(height * MIST_SCALE);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(MIST_SCALE, MIST_SCALE);
  ctx.fillStyle = mix(P.blue, P.white, 0.72);
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 420; i++) {
    const [x, y, r] = [noise(i) * width, noise(i * 3) * height, 40 + noise(i * 5) * 90];
    const puff = ctx.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, i % 3 ? mix(P.white, P.white, 0, 0.5) : mix(P.blue, P.royal, 0.1, 0.3));
    puff.addColorStop(1, i % 3 ? mix(P.white, P.white, 0, 0) : mix(P.blue, P.royal, 0.1, 0));
    ctx.fillStyle = puff;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = "destination-out";
  return { canvas, ctx };
}

export function clearMist({ ctx }: Mist, x: number, y: number) {
  const hole = ctx.createRadialGradient(x, y, CLEARING * 0.5, x, y, CLEARING);
  hole.addColorStop(0, "rgb(0 0 0 / 1)");
  hole.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = hole;
  ctx.fillRect(x - CLEARING, y - CLEARING, CLEARING * 2, CLEARING * 2);
}

function drawPin(ctx: Ctx, { x, y, name }: Place, bob: number, label: boolean) {
  ctx.save();
  ctx.translate(x, y - 30 + bob);
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.bezierCurveTo(-3, 8, -11, 5, -11, -4);
  ctx.arc(0, -4, 11, Math.PI, 0);
  ctx.bezierCurveTo(11, 5, 3, 8, 0, 16);
  const gold = ctx.createLinearGradient(-11, -15, 11, 12);
  gold.addColorStop(0, "#fff3c9");
  gold.addColorStop(0.4, P.yellow);
  gold.addColorStop(1, P.ochre);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = P.navy;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = P.navy;
  ctx.beginPath();
  ctx.arc(0, -4, 4.4, 0, Math.PI * 2);
  ctx.fill();
  if (label) {
    ctx.font = "600 14px Kanit, Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    const width = ctx.measureText(name).width + 16;
    ctx.fillStyle = mix(P.navy, P.black, 0.35, 0.88);
    ctx.beginPath();
    ctx.roundRect(-width / 2, -42, width, 21, 10);
    ctx.fill();
    ctx.fillStyle = P.white;
    ctx.fillText(name, 0, -26.5);
  }
  ctx.restore();
}

/** A twinkle that says something here is waiting to be found. */
function drawTwinkle(ctx: Ctx, { x, y }: Place, time: number) {
  const pulse = (time * 0.8) % 1;
  ctx.strokeStyle = mix(P.yellow, P.white, 0.4, 1 - pulse);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 12 + pulse * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = P.yellow;
  ctx.strokeStyle = P.navy;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const [r, a] = [i % 2 ? 5 : 15 + Math.sin(time * 5) * 2, (i * Math.PI) / 4];
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export type CampusScene = {
  map: CampusMap;
  places: Place[];
  image: HTMLImageElement;
  mist: Mist;
  flyer: Flyer;
  found: ReadonlySet<string>;
  /** Names are hidden while a clue is being solved. */
  searching: boolean;
  /** A place to point toward. */
  hint: Place | undefined;
  /** Screen pixels at the top that the clue covers. */
  covered: number;
  time: number;
};

/** `zoom` is how many screen pixels one map unit covers. */
export function drawCampus(ctx: Ctx, screen: { width: number; height: number }, zoom: number, scene: CampusScene) {
  const { map, places, image, mist, flyer, found, searching, hint, covered, time } = scene;
  const view = { width: screen.width / zoom, height: screen.height / zoom };
  const at = viewFor(flyer, map, view, covered / zoom);
  ctx.save();
  ctx.fillStyle = P.navy;
  ctx.fillRect(0, 0, screen.width, screen.height);
  ctx.scale(zoom, zoom);
  ctx.translate(-at.x, -at.y);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, map.width, map.height);
  ctx.globalAlpha = 0.97;
  ctx.drawImage(mist.canvas, 0, 0, map.width, map.height);
  ctx.globalAlpha = 1;

  for (const place of places) {
    if (found.has(place.id)) {
      if (!searching) drawPin(ctx, place, Math.sin(time * 2 + place.x) * 1.5, distance(place, flyer) < 210);
    } else if (!searching && distance(place, flyer) < 165) drawTwinkle(ctx, place, time);
  }

  const speed = Math.hypot(flyer.vx, flyer.vy);
  drawOspreyFromAbove(ctx, flyer.x, flyer.y, flyer.heading, (time * (0.7 + speed / 170)) % 1);

  if (hint && distance(hint, flyer) > 60) {
    const angle = Math.atan2(hint.y - flyer.y, hint.x - flyer.x);
    ctx.save();
    ctx.translate(flyer.x + Math.cos(angle) * 62, flyer.y + Math.sin(angle) * 62);
    ctx.rotate(angle);
    ctx.fillStyle = P.yellow;
    ctx.strokeStyle = P.navy;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // The whole campus in the corner, so players learn how the parts fit together.
  const small = Math.min(190, screen.width * 0.27) / map.width;
  const [left, top] = [12, screen.height - map.height * small - 12];
  ctx.save();
  ctx.shadowColor = "rgb(0 10 30 / 0.6)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = P.white;
  ctx.beginPath();
  ctx.roundRect(left - 2, top - 2, map.width * small + 4, map.height * small + 4, 6);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(left, top);
  ctx.beginPath();
  ctx.roundRect(0, 0, map.width * small, map.height * small, 4);
  ctx.clip();
  ctx.scale(small, small);
  ctx.drawImage(image, 0, 0, map.width, map.height);
  ctx.drawImage(mist.canvas, 0, 0, map.width, map.height);
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, r / small, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1 / small;
    ctx.strokeStyle = P.navy;
    ctx.stroke();
  };
  if (!searching) for (const place of places) if (found.has(place.id)) dot(place.x, place.y, 3, P.yellow);
  ctx.strokeStyle = P.white;
  ctx.lineWidth = 1.2 / small;
  ctx.strokeRect(at.x, at.y, view.width, view.height);
  dot(flyer.x, flyer.y, 4, P.orange);
  ctx.restore();
}

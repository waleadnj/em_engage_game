import { makeArt, type Art, type Ctx } from "./art";

/**
 * Fits a canvas to its box. Drawing is done in scene units; `unit` is how many CSS pixels each one covers.
 * On larger screens two CSS pixels share one canvas pixel, which keeps a little of the console look.
 */
export function fitCanvas(canvas: HTMLCanvasElement, unit: number, previous: Stage | null): Stage | null {
  // A canvas has no size for a moment while the page changes. There is nothing to draw then.
  if (canvas.clientWidth === 0 || canvas.clientHeight === 0) return null;
  const pixel = canvas.clientWidth >= 640 ? 2 : 1;
  const density = unit / pixel;
  canvas.width = Math.ceil(canvas.clientWidth / pixel);
  canvas.height = Math.ceil(canvas.clientHeight / pixel);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(density, 0, 0, density, 0, 0);
  return {
    ctx,
    density,
    width: canvas.width / density,
    height: canvas.height / density,
    art: previous?.density === density ? previous.art : makeArt(density),
  };
}

export type Stage = { ctx: Ctx; density: number; width: number; height: number; art: Art };

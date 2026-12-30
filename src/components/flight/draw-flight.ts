import { drawBird, drawClouds, drawLake, drawPine, drawPines, drawPlatform, drawSky, drawSun, rect } from "@/components/scene/draw-scene";
import { drawSprite, GOLD_FISH, GULL, PALETTE as P, STORM } from "@/components/scene/sprites";
import { fishY, gullX, HEIGHT, PERCH, WATER, type Flight } from "./flight-sim";

const HORIZON = 74;

export function drawFlight(ctx: CanvasRenderingContext2D, width: number, flight: Flight, clock: number, paused = false) {
  const birdScreenX = Math.round(Math.min(width * 0.28, 110));
  const camera = Math.round(flight.x) - birdScreenX;
  const { course, time } = flight;
  const sunX = Math.round(width * 0.72);

  drawSky(ctx, width, HORIZON);
  drawSun(ctx, sunX, HORIZON);
  drawClouds(ctx, width, HEIGHT, camera, clock);
  drawPines(ctx, width, camera, HORIZON + 1, { speed: 0.12, gap: 7, min: 9, range: 9, dark: P.royal, light: P.royal, seed: 11 });
  rect(ctx, P.royal, 0, HORIZON - 5, width, 5);
  drawLake(ctx, width, HORIZON, HEIGHT, camera, sunX, clock);

  for (const nestX of [0, course.length]) {
    const x = Math.round(nestX - camera);
    if (x > -40 && x < width + 40) drawPlatform(ctx, x, PERCH + 7, HEIGHT);
  }

  for (const obstacle of course.obstacles) {
    const x = Math.round((obstacle.kind === "gull" ? gullX(obstacle, time) : obstacle.x) - camera);
    if (x < -40 || x > width + 40) continue;
    if (obstacle.kind === "pine") drawPine(ctx, x, HEIGHT + 4, HEIGHT + 4 - obstacle.top, P.navy, P.royal);
    if (obstacle.kind === "storm") {
      drawSprite(ctx, STORM, x - 20, Math.round(obstacle.bottom) - 17);
      if (Math.floor(clock * 5 + obstacle.x) % 7 === 0) rect(ctx, P.yellow, x - 1, Math.round(obstacle.bottom) - 5, 2, 7);
    }
    if (obstacle.kind === "gull") drawSprite(ctx, GULL[Math.floor(clock * 7) % 2]!, x - 10, Math.round(obstacle.y) - 5);
  }

  for (const fish of course.fish) {
    const y = fish.caught ? null : fishY(fish, flight.x);
    const x = Math.round(fish.x - camera);
    if (y === null) continue;
    // Rings on the water where it leapt.
    rect(ctx, P.white, x - 10, WATER + 2, 20, 1);
    rect(ctx, P.navy, x - 8, WATER + 3, 16, 2);
    rect(ctx, P.white, x - 6, WATER + 5, 12, 1);
    drawSprite(ctx, GOLD_FISH, x - 6, Math.round(y) - 3);
  }

  const hidden = !paused && flight.dazed > 0 && Math.floor(clock * 14) % 2 === 0;
  if (!hidden) {
    const wobble = flight.dazed > 0 ? Math.round(Math.sin(clock * 30) * 2) : 0;
    const perched = flight.x === 0 || flight.done;
    const pose = perched ? "perched" : flight.vy > 35 ? "swoop" : "flap";
    drawBird(ctx, flight.x - camera, Math.round(flight.y) + (perched ? 8 : 8 + wobble), pose, clock);
  }

  // How far to the next nest.
  const bar = Math.min(110, Math.round(width * 0.32));
  const left = Math.round((width - bar) / 2);
  rect(ctx, P.black, left - 2, 5, bar + 4, 7);
  rect(ctx, P.white, left - 1, 6, bar + 2, 5);
  rect(ctx, P.navy, left, 7, bar, 3);
  rect(ctx, P.yellow, left, 7, Math.round(bar * Math.min(1, flight.x / course.length)), 3);
}

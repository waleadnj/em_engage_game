/**
 * The rules of a flight, with no drawing or browser code, so they can be tested.
 * Distances are in scene pixels and y grows downward.
 */

export const HEIGHT = 128;
/** Where fish leave the water. */
export const WATER = 112;
export const STEP = 1 / 60;
const SECONDS = 15;
const CEILING = 16;
const LOWEST = WATER - 8;
/** The osprey steers itself while leaving one nest and reaching the next. */
const TAKEOFF = 70;
const LANDING = 90;
export const PERCH = 76;
const RISE = -78;
const DIVE = 88;

export type Input = "rise" | "dive" | "glide";
export type Fish = { x: number; peak: number; caught: boolean };
export type Obstacle =
  | { kind: "pine"; x: number; top: number }
  | { kind: "storm"; x: number; bottom: number }
  | { kind: "gull"; x: number; y: number };
export type Course = { speed: number; length: number; fish: Fish[]; obstacles: Obstacle[] };
export type Flight = {
  course: Course;
  time: number;
  x: number;
  y: number;
  vy: number;
  fish: number;
  /** Seconds left of flickering after a bump. Nothing can hit the osprey meanwhile. */
  dazed: number;
  done: boolean;
};
export type Happening = "catch" | "hit" | null;

/** A small repeatable random generator: the same seed always makes the same course. */
function generator(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Later legs are a little faster and busier, and bring in new obstacles one at a time. */
export function makeCourse(leg: number, seed: number): Course {
  const random = generator(seed);
  const between = (low: number, high: number) => low + random() * (high - low);
  const speed = Math.min(100, 68 + leg * 6);
  const length = Math.round(speed * SECONDS);
  const kinds = (["pine", "storm", "gull"] as const).slice(0, Math.max(1, leg));
  const fish: Fish[] = [];
  const obstacles: Obstacle[] = [];

  for (let x = TAKEOFF + 100; x < length - LANDING - 60; x += speed * 1.15) {
    fish.push({ x, peak: between(12, 76), caught: false });
    if (random() > 0.4 + leg * 0.08) continue;
    const at = x + speed * 0.58;
    const kind = kinds[Math.floor(random() * kinds.length)]!;
    if (kind === "pine") obstacles.push({ kind, x: at, top: between(62, 82) });
    if (kind === "storm") obstacles.push({ kind, x: at, bottom: between(38, 54) });
    if (kind === "gull") obstacles.push({ kind, x: at + (GULL_SPEED * at) / speed, y: between(40, 80) });
  }
  return { speed, length, fish, obstacles };
}

export const newFlight = (course: Course): Flight => ({
  course: { ...course, fish: course.fish.map((fish) => ({ ...fish })) },
  time: 0,
  x: 0,
  y: PERCH,
  vy: 0,
  fish: 0,
  dazed: 0,
  done: false,
});

const LEAP_START = 100;
const LEAP_LENGTH = 200;
/** A fish's height, or null while under water. It leaps as the osprey comes near, and peaks as they meet. */
export function fishY(fish: Fish, birdX: number): number | null {
  const progress = (LEAP_START - (fish.x - birdX)) / LEAP_LENGTH;
  if (progress <= 0 || progress >= 1) return null;
  return WATER - Math.sin(progress * Math.PI) * fish.peak;
}

const GULL_SPEED = 24;
export const gullX = (gull: { x: number }, time: number) => gull.x - GULL_SPEED * time;

/** Kinder than the artwork: near misses miss. */
function touches(obstacle: Obstacle, { x, y, time }: Flight): boolean {
  switch (obstacle.kind) {
    case "pine": {
      // Pines widen toward the bottom.
      const depth = y + 3 - obstacle.top;
      return depth > 0 && Math.abs(x - obstacle.x) < 6 + depth * 0.22;
    }
    case "storm":
      return y - 3 < obstacle.bottom && Math.abs(x - obstacle.x) < 19;
    case "gull":
      return Math.abs(x - gullX(obstacle, time)) < 13 && Math.abs(y - obstacle.y) < 6;
  }
}

/** Moves the flight on by one STEP and says what happened. Changes `flight` in place. */
export function advance(flight: Flight, input: Input): Happening {
  if (flight.done) return null;
  const { course } = flight;
  flight.time += STEP;
  flight.x += course.speed * STEP;
  flight.dazed = Math.max(0, flight.dazed - STEP);

  const remaining = course.length - flight.x;
  if (remaining <= 0) {
    flight.done = true;
    flight.y = PERCH;
    return null;
  }
  if (flight.x < TAKEOFF) {
    flight.y = PERCH - Math.sin((flight.x / TAKEOFF) * (Math.PI / 2)) * 14;
    return null;
  }
  if (remaining < LANDING) {
    flight.y += (PERCH - flight.y) * Math.min(1, 5 * STEP);
    return null;
  }

  const target = input === "rise" ? RISE : input === "dive" ? DIVE : 0;
  flight.vy += (target - flight.vy) * 7 * STEP;
  flight.y += flight.vy * STEP;
  if (flight.y < CEILING || flight.y > LOWEST) {
    flight.y = Math.min(LOWEST, Math.max(CEILING, flight.y));
    flight.vy = 0;
  }

  if (flight.dazed === 0 && course.obstacles.some((obstacle) => touches(obstacle, flight))) {
    flight.dazed = 1.3;
    flight.fish = Math.max(0, flight.fish - 1);
    return "hit";
  }
  for (const fish of course.fish) {
    const y = fish.caught ? null : fishY(fish, flight.x);
    if (y === null || Math.abs(fish.x - flight.x) > 16 || Math.abs(y - flight.y) > 10) continue;
    fish.caught = true;
    flight.fish += 1;
    return "catch";
  }
  return null;
}

import type { Place } from "@/lib/place-content";

/** The rules of flying over a map, with no drawing, so they can be tested. */
export const LANDING_RANGE = 46;
/** After leaving a place, how far to go before it can open again. */
export const LEAVE_RANGE = 72;
const SPEED = 170;
const EDGE = 30;

export type Flyer = { x: number; y: number; vx: number; vy: number; heading: number };
export type Steer = { x: number; y: number };

export const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export function nearest<T extends { x: number; y: number }>(places: T[], from: { x: number; y: number }): T | undefined {
  return places.reduce<T | undefined>((best, place) => (!best || distance(place, from) < distance(best, from) ? place : best), undefined);
}

/** The place under the osprey, if there is one. */
export function placeBelow(places: Place[], flyer: Flyer): Place | undefined {
  const place = nearest(places, flyer);
  return place && distance(place, flyer) <= LANDING_RANGE ? place : undefined;
}

/** The place whose pin or building was tapped. Pins float above the spot they mark. */
export function placeTapped(places: Place[], at: { x: number; y: number }): Place | undefined {
  const reach = (place: Place) => Math.min(distance(place, at), distance({ x: place.x, y: place.y - 34 }, at));
  const place = places.toSorted((a, b) => reach(a) - reach(b))[0];
  return place && reach(place) <= 30 ? place : undefined;
}

/** Straight there, easing off on arrival. */
export function steerToward(flyer: Flyer, target: { x: number; y: number }): Steer {
  const [dx, dy] = [target.x - flyer.x, target.y - flyer.y];
  const away = Math.hypot(dx, dy);
  if (away < 2) return { x: 0, y: 0 };
  const pace = Math.min(1, away / 45);
  return { x: (dx / away) * pace, y: (dy / away) * pace };
}

export function fly(flyer: Flyer, steer: Steer, size: { width: number; height: number }, seconds: number): Flyer {
  const pull = Math.hypot(steer.x, steer.y);
  // Diagonals are no faster than straight lines.
  const limit = pull > 1 ? 1 / pull : 1;
  const ease = Math.min(1, 5 * seconds);
  const vx = flyer.vx + (steer.x * limit * SPEED - flyer.vx) * ease;
  const vy = flyer.vy + (steer.y * limit * SPEED - flyer.vy) * ease;
  const target = Math.hypot(vx, vy) > 12 ? Math.atan2(vy, vx) : flyer.heading;
  // Turns the short way round.
  const turn = Math.atan2(Math.sin(target - flyer.heading), Math.cos(target - flyer.heading));
  return {
    x: Math.min(size.width - EDGE, Math.max(EDGE, flyer.x + vx * seconds)),
    y: Math.min(size.height - EDGE, Math.max(EDGE, flyer.y + vy * seconds)),
    vx,
    vy,
    heading: flyer.heading + turn * Math.min(1, 7 * seconds),
  };
}

/**
 * Where the view sits: centered on the osprey, without showing past the edge of the map.
 * `covered` is how much of the top is hidden behind something, so the osprey stays in the clear below it.
 */
export function viewFor(flyer: { x: number; y: number }, map: { width: number; height: number }, view: { width: number; height: number }, covered = 0) {
  const place = (at: number, whole: number, seen: number) =>
    seen >= whole ? (whole - seen) / 2 : Math.min(whole - seen, Math.max(0, at - seen / 2));
  return { x: place(flyer.x, map.width, view.width), y: place(flyer.y, map.height, view.height - covered) - covered };
}

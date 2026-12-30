import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { distance, fly, LANDING_RANGE, nearest, placeBelow, placeTapped, steerToward, viewFor, type Flyer } from "@/components/campus/campus-flight";
import { campusMaps } from "@/content/campus-maps";

describe.each(campusMaps)("the $name map", (map) => {
  it("has its picture, and room to land on every place", () => {
    expect(existsSync(`public${map.image}`)).toBe(true);
    for (const place of map.places) {
      expect(place.x).toBeGreaterThan(40);
      expect(place.x).toBeLessThan(map.width - 40);
      expect(place.y).toBeGreaterThan(40);
      expect(place.y).toBeLessThan(map.height - 40);
      const others = map.places.filter((other) => other !== place);
      // Landing areas must not overlap, or the wrong building could open.
      expect(distance(nearest(others, place)!, place), place.name).toBeGreaterThan(LANDING_RANGE * 2);
    }
  });

  it("has a different id, name and clue for every place, and no clue that gives the name away", () => {
    for (const key of ["id", "name", "clue"] as const) expect(new Set(map.places.map((p) => p[key])).size).toBe(map.places.length);
    for (const { name, clue } of map.places) expect(clue.toLowerCase()).not.toContain(name.toLowerCase().replace(/ \(.*/, ""));
  });

  it("can be flown from any place to any other in a few seconds", () => {
    for (const from of map.places) {
      for (const to of map.places) {
        let flyer: Flyer = { x: from.x, y: from.y, vx: 0, vy: 0, heading: 0 };
        let seconds = 0;
        while (distance(to, flyer) > 5 && seconds < 20) {
          flyer = fly(flyer, steerToward(flyer, to), map, 1 / 60);
          seconds += 1 / 60;
        }
        expect(seconds).toBeLessThan(12);
        expect(placeBelow(map.places, flyer)).toBe(to);
      }
    }
  });
});

it("knows which pin was tapped, and ignores taps on open ground", () => {
  const { places } = campusMaps[0]!;
  for (const place of places) {
    expect(placeTapped(places, place)).toBe(place);
    expect(placeTapped(places, { x: place.x, y: place.y - 34 })).toBe(place);
  }
  expect(placeTapped(places, { x: 300, y: 900 })).toBeUndefined();
});

it("keeps the osprey on the map, and no faster on a diagonal", () => {
  const size = { width: 500, height: 400 };
  let flyer: Flyer = { x: 250, y: 200, vx: 0, vy: 0, heading: 0 };
  for (let i = 0; i < 60; i++) flyer = fly(flyer, { x: 1, y: 1 }, size, 1 / 60);
  expect(Math.hypot(flyer.vx, flyer.vy)).toBeLessThan(171);
  for (let i = 0; i < 600; i++) flyer = fly(flyer, { x: 1, y: 1 }, size, 1 / 60);
  expect([flyer.x, flyer.y]).toEqual([470, 370]);
});

it("never shows past the edge of the map, unless the map is smaller than the view", () => {
  const map = { width: 1000, height: 800 };
  expect(viewFor({ x: 0, y: 0 }, map, { width: 400, height: 300 })).toEqual({ x: 0, y: 0 });
  expect(viewFor({ x: 1000, y: 800 }, map, { width: 400, height: 300 })).toEqual({ x: 600, y: 500 });
  expect(viewFor({ x: 500, y: 400 }, map, { width: 1400, height: 300 })).toEqual({ x: -200, y: 250 });
});

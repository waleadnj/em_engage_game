import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { distance, fly, LANDING_RANGE, placeBelow, placeTapped, steerToward, viewFor, type Flyer } from "@/components/campus/campus-flight";
import { campusMaps, findMap } from "@/content/campus-maps";
import { starterPlaces } from "@/content/starter-places";
import { findPlaceProblems, LEAST_APART, type Place } from "@/lib/place-content";

const placesOn = (mapId: string): Place[] => starterPlaces.filter((place) => place.mapId === mapId).map((place) => ({ ...place, photo: null }));

describe.each(campusMaps)("the $name map", (map) => {
  const places = placesOn(map.id);

  it("has its picture, and starter places that are ready to publish together", () => {
    expect(existsSync(`public${map.image}`)).toBe(true);
    for (const place of places) {
      expect(findPlaceProblems(place, map, places.filter((other) => other !== place)), place.name).toEqual([]);
    }
  });

  it("can be flown from any place to any other in a few seconds", () => {
    for (const from of places) {
      for (const to of places) {
        let flyer: Flyer = { x: from.x, y: from.y, vx: 0, vy: 0, heading: 0 };
        let seconds = 0;
        while (distance(to, flyer) > 5 && seconds < 20) {
          flyer = fly(flyer, steerToward(flyer, to), map, 1 / 60);
          seconds += 1 / 60;
        }
        expect(seconds).toBeLessThan(12);
        expect(placeBelow(places, flyer)).toBe(to);
      }
    }
  });
});

it("knows which pin was tapped, and ignores taps on open ground", () => {
  const places = placesOn("galloway");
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

it("keeps the osprey in the middle of what a clue leaves open, even at the top of the map", () => {
  const map = { width: 1000, height: 800 };
  const view = { width: 400, height: 300 };
  const onScreen = (y: number) => y - viewFor({ x: 500, y }, map, view, 100).y;
  expect(onScreen(400)).toBe(200);
  expect(onScreen(30)).toBe(130);
  expect(onScreen(800)).toBe(300);
});

describe("checks before publishing a place", () => {
  const map = findMap("galloway")!;
  const [first, second] = placesOn("galloway") as [Place, Place];
  const messages = (place: Place, others: Place[] = []) => findPlaceProblems(place, map, others).map((problem) => problem.message);

  it("lists what an empty place still needs", () => {
    const empty: Place = { ...first, name: " ", about: "", funFact: "", clue: "" };
    expect(messages(empty)).toEqual(["Add a name.", "Say what's in this place.", "Add a fun fact.", "Add a clue."]);
  });

  it("catches a clue that names the place, a repeated name, and an undescribed photo", () => {
    expect(messages({ ...first, clue: "Fly to the CAMPUS CENTER now." })).toEqual([expect.stringContaining("gives away the name")]);
    expect(messages({ ...second, name: "campus center " }, [first])).toEqual([expect.stringContaining("has this name")]);
    expect(messages({ ...first, photo: { id: crypto.randomUUID(), alt: "" } })).toEqual([expect.stringContaining("Describe the photo")]);
  });

  it("keeps landing areas apart and away from the edge", () => {
    expect(LEAST_APART).toBeGreaterThan(LANDING_RANGE * 2);
    expect(messages({ ...second, x: first.x + 50, y: first.y }, [first])).toEqual([expect.stringContaining("too close to Campus Center")]);
    expect(messages({ ...first, x: 5 })).toEqual([expect.stringContaining("edge of the map")]);
  });
});

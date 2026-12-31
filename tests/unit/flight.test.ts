import { describe, expect, it } from "vitest";
import { advance, fishY, makeCourse, newFlight, STEP, type Course, type Flight, type Input } from "@/components/flight/flight-sim";

const LEGS = [1, 2, 3, 4, 5, 6, 7];
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i * 7919 + 1);

function fly(course: Course, pilot: (flight: Flight) => Input) {
  const flight = newFlight(course);
  let hits = 0;
  while (!flight.done) if (advance(flight, pilot(flight)) === "hit") hits++;
  return { flight, hits };
}

/** Tries every choice of controls, ten times a second, and says whether any gets through untouched. */
function canBeFlownCleanly(course: Course): boolean {
  const empty = { ...course, fish: [] };
  let open = [newFlight(empty)];
  while (open.length > 0) {
    const next = new Map<string, Flight>();
    for (const from of open) {
      for (const input of ["rise", "dive", "glide"] as const) {
        const flight = { ...from };
        let clean = true;
        for (let i = 0; i < 6 && clean; i++) clean = advance(flight, input) !== "hit";
        if (!clean) continue;
        if (flight.done) return true;
        next.set(`${Math.round(flight.y / 3)}:${Math.round(flight.vy / 25)}`, flight);
      }
    }
    open = [...next.values()];
  }
  return false;
}

describe("flight courses", () => {
  it.each(LEGS)("leg %i can always be flown without a hit", (leg) => {
    for (const seed of seeds(40)) expect(canBeFlownCleanly(makeCourse(leg, seed)), `seed ${seed}`).toBe(true);
    // Trying every route takes a few seconds, and longer on a busy computer.
  }, 30_000);

  it("last about 15 seconds, whatever the player does", () => {
    for (const leg of LEGS) {
      for (const input of ["rise", "dive", "glide"] as const) {
        const { flight } = fly(makeCourse(leg, 5), () => input);
        expect(flight.time).toBeCloseTo(15, 0);
      }
    }
  });

  it("are the same for the same seed, and have fish to catch", () => {
    expect(makeCourse(3, 42)).toEqual(makeCourse(3, 42));
    expect(makeCourse(3, 42)).not.toEqual(makeCourse(3, 43));
    for (const leg of LEGS) expect(makeCourse(leg, 9).fish.length).toBeGreaterThanOrEqual(8);
  });

  it("bring in obstacles one kind at a time", () => {
    const kinds = (leg: number) => new Set(seeds(40).flatMap((seed) => makeCourse(leg, seed).obstacles.map((o) => o.kind)));
    expect([...kinds(1)]).toEqual(["pine"]);
    expect(kinds(2).size).toBe(2);
    expect(kinds(3).size).toBe(3);
  });

  it("reward watching the fish over any fixed habit", () => {
    const rate = (pilot: (flight: Flight) => Input) => {
      let caught = 0;
      let total = 0;
      for (const leg of LEGS)
        for (const seed of seeds(20)) {
          const { flight } = fly(makeCourse(leg, seed), pilot);
          caught += flight.course.fish.filter((fish) => fish.caught).length;
          total += flight.course.fish.length;
        }
      return caught / total;
    };
    const toward = (y: number, target: number): Input => (y > target + 4 ? "rise" : y < target - 4 ? "dive" : "glide");
    // Reacts only to fish already in the air, as a person would.
    const watching = rate(({ x, y, course }) => {
      const next = course.fish.find((fish) => !fish.caught && fish.x > x - 10 && fish.x < x + 80);
      return next ? toward(y, fishY(next, next.x)!) : "glide";
    });
    expect(watching).toBeGreaterThan(0.85);
    for (const height of [95, 85, 75, 62, 50]) expect(rate(({ y }) => toward(y, height))).toBeLessThan(0.5);
  });
});

it("a hit costs one fish, never goes below zero, and gives a moment's grace", () => {
  const course: Course = { speed: 70, length: 1050, fish: [], obstacles: [{ kind: "storm", x: 300, bottom: 200 }] };
  const flight = newFlight(course);
  const happened: number[] = [];
  while (!flight.done) if (advance(flight, "glide") === "hit") happened.push(flight.time);
  expect(happened).toHaveLength(1);
  expect(flight.fish).toBe(0);
  const richer = newFlight(course);
  richer.fish = 3;
  while (!richer.done) advance(richer, "glide");
  expect(richer.fish).toBe(2);
  expect(richer.dazed).toBeLessThan(STEP);
});

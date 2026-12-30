import { z } from "zod";
import type { CampusMap } from "@/content/campus-maps";
import type { Problem } from "@/lib/trail-content";

/** The shape of a place on a campus map, shared by the editor, the game and the database. */

export const PLACE_LIMITS = { name: 60, about: 300, funFact: 300, clue: 250, photoAlt: 200 } as const;

/** Landing areas reach 46 map units, so closer places could open each other. */
export const LEAST_APART = 93;
const EDGE = 40;

const text = (max: number) => z.string().max(max);

/** Accepts unfinished work. findPlaceProblems decides whether a place is ready to publish. */
export const placeContentSchema = z.object({
  name: text(PLACE_LIMITS.name),
  /** Where to land, in map units from the picture's top left. */
  x: z.number().int().min(0).max(20_000),
  y: z.number().int().min(0).max(20_000),
  about: text(PLACE_LIMITS.about),
  funFact: text(PLACE_LIMITS.funFact),
  /** Describes the place without naming it. */
  clue: text(PLACE_LIMITS.clue),
  photo: z.object({ id: z.uuid(), alt: text(PLACE_LIMITS.photoAlt) }).nullable(),
});

export type PlaceContent = z.infer<typeof placeContentSchema>;
export type Place = PlaceContent & { id: string };

/** "Townsend Residential Life Center (TRLC)" without the part in brackets. */
export const shortName = (name: string) => name.replace(/\s*\(.*/, "").trim();

/** Everything that must be fixed before a place can be published. `others` are the places already on the map. */
export function findPlaceProblems(place: PlaceContent, map: CampusMap, others: PlaceContent[] = []): Problem[] {
  const problems: Problem[] = [];
  const add = (where: string, message: string) => problems.push({ where, message });
  const blank = (value: string) => value.trim() === "";
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

  if (blank(place.name)) add("Name", "Add a name.");
  else if (others.some((other) => same(other.name, place.name))) add("Name", "Another place on this map has this name.");
  if (blank(place.about)) add("What's there", "Say what's in this place.");
  if (blank(place.funFact)) add("Fun fact", "Add a fun fact.");
  if (blank(place.clue)) add("Clue", "Add a clue.");
  else if (!blank(place.name) && place.clue.toLowerCase().includes(shortName(place.name).toLowerCase())) {
    add("Clue", "The clue gives away the name. Describe the place instead.");
  }
  if (place.photo && blank(place.photo.alt)) add("Photo", "Describe the photo for people who can't see it.");
  if (place.x < EDGE || place.y < EDGE || place.x > map.width - EDGE || place.y > map.height - EDGE) {
    add("Position", "Move the pin a little further from the edge of the map.");
  }
  const crowding = others.find((other) => Math.hypot(other.x - place.x, other.y - place.y) < LEAST_APART);
  if (crowding) add("Position", `This is too close to ${crowding.name}. Move the pin a little further away.`);
  return problems;
}

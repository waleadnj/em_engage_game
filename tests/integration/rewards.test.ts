import { beforeEach, describe, expect, it } from "vitest";
import type { BadgeCriteria } from "@/lib/badge-rules";
import { db } from "@/lib/db";
import type { Actor } from "@/server/permissions";
import { listCampusProgress, recordPlace } from "@/server/services/campus";
import { setPlaceVisible } from "@/server/services/places";
import { getProgress } from "@/server/services/progress";
import { deleteBadge, deleteLevel, listBadges, listLevels, saveBadge, saveLevel, setBadgeRetired } from "@/server/services/rewards";
import { setCampusEnabled } from "@/server/services/settings";
import { createActor, playTrail, publishedContent, resetDatabase, STUDENT_MISSION } from "./helpers";

let publisher: Actor;
let student: Actor;
beforeEach(async () => {
  await resetDatabase();
  publisher = await createActor("CONTENT_ADMIN");
  student = await createActor();
});

const badge = (criteria: BadgeCriteria, name = "Test Badge") => ({ name, description: "For testing.", icon: "star" as const, criteria });
const held = async (actor: Actor) => (await getProgress(actor)).badges.filter((b) => b.earned).map((b) => b.name);
const find = (placeId: string, solved = false) => recordPlace(student, { mapId: "galloway", placeId, solved });
const placeIds = async () => (await listCampusProgress(student))[0]!.places.map((place) => place.id);

describe("earning badges", () => {
  it("works for every kind of rule", async () => {
    const { mission } = await publishedContent(STUDENT_MISSION);
    const rules: [string, BadgeCriteria][] = [
      ["One trail", { type: "missions_completed", count: 1 }],
      ["Two trails", { type: "missions_completed", count: 2 }],
      ["This trail", { type: "trail_completed", missionId: mission.id }],
      ["Sixty", { type: "quiz_score", minPercent: 60 }],
      ["Sixty-one", { type: "quiz_score", minPercent: 61 }],
      ["Two places", { type: "places_found", count: 2 }],
      ["One clue", { type: "clues_solved", count: 1 }],
    ];
    for (const [name, criteria] of rules) await saveBadge(publisher, badge(criteria, name));
    expect(await held(student)).toEqual([]);
    const { newBadges } = await playTrail(student, 3);
    expect(newBadges.map((b) => b.name)).toEqual(["First Steps", "One trail", "Sixty", "This trail"]);
    expect(await find("lodge")).toEqual([]);
    expect((await find("trlc")).map((b) => b.name)).toEqual(["Two places"]);
    expect((await find("trlc", true)).map((b) => b.name)).toEqual(["One clue"]);
    expect(await find("trlc", true)).toEqual([]);
  });

  it("gives the map badge for every place players can see", async () => {
    await setPlaceVisible(publisher, "usc2", false);
    const ids = await placeIds();
    expect(ids).toHaveLength(9);
    for (const id of ids.slice(1)) expect(await find(id)).toEqual([]);
    expect((await find(ids[0]!)).map((b) => b.name)).toEqual(["Campus Explorer"]);
  });

  it("counts past play when a badge is added or changed, and never takes one back", async () => {
    await playTrail(student, 3);
    const other = await createActor();
    expect(await saveBadge(publisher, badge({ type: "quiz_score", minPercent: 60 }))).toEqual({ awarded: 1 });
    expect(await held(student)).toContain("Test Badge");
    expect(await held(other)).toEqual([]);
    const { id } = (await listBadges(publisher)).find((b) => b.name === "Test Badge")!;
    expect(await saveBadge(publisher, { ...badge({ type: "quiz_score", minPercent: 100 }), id })).toEqual({ awarded: 0 });
    expect(await held(student)).toContain("Test Badge");
    expect(await db.engagementEvent.count({ where: { eventName: "badge_earned", relatedEntityId: id } })).toBe(1);
  });

  it("keeps a retired badge with those who have it, and stops anyone else earning it", async () => {
    await playTrail(student);
    const { id } = (await listBadges(publisher)).find((b) => b.name === "First Steps")!;
    await expect(deleteBadge(publisher, id)).rejects.toMatchObject({ code: "INVALID" });
    await setBadgeRetired(publisher, id, true);
    const later = await createActor();
    await playTrail(later);
    expect(await held(student)).toContain("First Steps");
    expect((await getProgress(later)).badges.map((b) => b.name)).not.toContain("First Steps");
    // Bringing it back rewards anyone who earned it meanwhile.
    await setBadgeRetired(publisher, id, false);
    expect(await held(later)).toContain("First Steps");
  });

  it("doesn't dangle campus badges while the map is off", async () => {
    expect((await getProgress(student)).badges.map((b) => b.name)).toContain("Campus Explorer");
    await setCampusEnabled(publisher, false);
    expect((await getProgress(student)).badges.map((b) => b.name)).toEqual(["First Steps", "Trivia Champion"]);
  });

  it("refuses repeated names and trails that were never published", async () => {
    await expect(saveBadge(publisher, badge({ type: "missions_completed", count: 1 }, "first steps"))).rejects.toMatchObject({ code: "INVALID" });
    const missing = badge({ type: "trail_completed", missionId: crypto.randomUUID() });
    await expect(saveBadge(publisher, missing)).rejects.toMatchObject({ code: "INVALID" });
  });
});

describe("levels", () => {
  const level = async (name: string) => (await listLevels(publisher)).levels.find((l) => l.name === name)!;
  const current = async () => (await getProgress(student)).level.name;

  it("never drop a player, however the numbers move", async () => {
    await playTrail(student); // 150 points
    expect(await current()).toBe("Explorer");
    const { id } = await level("Campus Insider");
    await saveLevel(publisher, { id, name: "Campus Insider", minimumPoints: 140 });
    expect(await current()).toBe("Campus Insider");
    await saveLevel(publisher, { id, name: "Campus Insider", minimumPoints: 600 });
    expect(await current()).toBe("Campus Insider");
    await expect(deleteLevel(publisher, id)).rejects.toMatchObject({ message: expect.stringContaining("Rename it") });
  });

  it("stay a single ladder that starts at zero", async () => {
    const first = await level("Newcomer");
    const next = await level("Explorer");
    for (const input of [
      { id: first.id, name: "Newcomer", minimumPoints: 10 },
      { id: next.id, name: "Explorer", minimumPoints: 0 },
      { id: next.id, name: "Explorer", minimumPoints: 400 },
      { name: "quest legend", minimumPoints: 5000 },
    ]) {
      await expect(saveLevel(publisher, input)).rejects.toMatchObject({ code: "INVALID" });
    }
    await expect(deleteLevel(publisher, first.id)).rejects.toMatchObject({ code: "INVALID" });
    await saveLevel(publisher, { name: "Halfway", minimumPoints: 250 });
    expect((await listLevels(publisher)).levels.map((l) => l.name)).toEqual(["Newcomer", "Explorer", "Halfway", "Campus Insider", "Trailblazer", "Quest Legend"]);
    await deleteLevel(publisher, (await level("Halfway")).id);
    const adds = await Promise.allSettled([1, 2, 3].map((n) => saveLevel(publisher, { name: `Same ${n}`, minimumPoints: 222 })));
    expect(adds.filter((add) => add.status === "fulfilled")).toHaveLength(1);
  });

  it("can be compared with what the live trails are worth", async () => {
    expect(await listLevels(publisher)).toMatchObject({ available: 150, trailCount: 1 });
  });
});

it("is for publishers and administrators", async () => {
  const writer = await createActor("CONTENT_AUTHOR");
  for (const attempt of [
    () => listBadges(writer),
    () => listLevels(writer),
    () => saveBadge(writer, badge({ type: "missions_completed", count: 1 })),
    () => saveLevel(writer, { name: "X", minimumPoints: 5 }),
    () => setBadgeRetired(student, "x", true),
    () => deleteBadge(student, "x"),
    () => deleteLevel(student, "x"),
  ]) {
    await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});

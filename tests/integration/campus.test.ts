import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { listCampusProgress, recordPlace } from "@/server/services/campus";
import { getProgress } from "@/server/services/progress";
import { setCampusEnabled } from "@/server/services/settings";
import { createActor, resetDatabase } from "./helpers";

beforeEach(resetDatabase);

const place = { mapId: "galloway", placeId: "lodge", solved: false };
const progress = async (actor: Parameters<typeof listCampusProgress>[0]) => {
  const { found, solved } = (await listCampusProgress(actor))[0]!;
  return { found, solved };
};

it("remembers what each player found and solved, once each", async () => {
  const [student, other] = [await createActor(), await createActor()];
  await Promise.all([1, 2, 3].map(() => recordPlace(student, place)));
  expect(await progress(student)).toEqual({ found: ["lodge"], solved: [] });
  await recordPlace(student, { ...place, solved: true });
  await recordPlace(student, { ...place, solved: true });
  expect(await progress(student)).toEqual({ found: ["lodge"], solved: ["lodge"] });
  expect(await progress(other)).toEqual({ found: [], solved: [] });
  expect(await db.engagementEvent.count({ where: { eventName: "place_found" } })).toBe(1);
  expect(await db.engagementEvent.count({ where: { eventName: "place_clue_solved" } })).toBe(1);
  // Points come only from trails and questions.
  expect((await getProgress(student)).points).toBe(0);
});

it("refuses places that don't exist, and staff", async () => {
  const student = await createActor();
  await expect(recordPlace(student, { ...place, placeId: "moon" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(recordPlace(student, { ...place, mapId: "mars" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(recordPlace(await createActor("CONTENT_ADMIN"), place)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("closes for everyone when switched off, and keeps what they found", async () => {
  const [student, publisher] = [await createActor(), await createActor("CONTENT_ADMIN")];
  await recordPlace(student, place);
  await setCampusEnabled(publisher, false);
  await expect(recordPlace(student, place)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await expect(listCampusProgress(student)).rejects.toMatchObject({ code: "NOT_FOUND" });
  await setCampusEnabled(publisher, true);
  expect((await progress(student)).found).toEqual(["lodge"]);
});

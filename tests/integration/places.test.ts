import sharp from "sharp";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { PlaceContent } from "@/lib/place-content";
import type { Actor } from "@/server/permissions";
import { listCampusProgress, recordPlace } from "@/server/services/campus";
import { readPhoto, savePhoto } from "@/server/services/photos";
import {
  createPlace,
  discardPlaceDraft,
  getPlace,
  listPlaces,
  publishPlace,
  savePlaceDraft,
  sendPlaceBack,
  setPlaceVisible,
  submitPlace,
} from "@/server/services/places";
import { addStarterPlaces } from "../../prisma/seed-content";
import { createActor, resetDatabase } from "./helpers";

let writer: Actor;
let publisher: Actor;
let student: Actor;
beforeEach(async () => {
  await resetDatabase();
  writer = await createActor("CONTENT_AUTHOR");
  publisher = await createActor("CONTENT_ADMIN");
  student = await createActor();
});

const onMap = async () => (await listCampusProgress(student))[0]!.places;
const names = async () => (await onMap()).map((place) => place.name);
const pond: PlaceContent = { name: "Duck Pond", x: 300, y: 900, about: "A pond.", funFact: "Ducks.", clue: "Quack.", photo: null };
const photoFile = (options: { gps?: boolean; type?: "jpeg" | "png"; width?: number } = {}) => {
  let picture = sharp({ create: { width: options.width ?? 1600, height: 900, channels: 3, background: "#0069aa" } });
  if (options.gps) picture = picture.withExif({ IFD0: { Artist: "Secret Person" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "39/1 29/1 0/1" } });
  return picture.toFormat(options.type ?? "jpeg").toBuffer().then((data) => new Blob([new Uint8Array(data)]));
};

describe("writing and publishing", () => {
  it("adds a new place only once a publisher approves it", async () => {
    const id = await createPlace(writer, "galloway");
    expect((await submitPlace(writer, id, 1)).problems.length).toBeGreaterThan(2);
    let revision = await savePlaceDraft(writer, id, 1, pond);
    await expect(publishPlace(writer, id, revision)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await submitPlace(writer, id, revision)).toEqual({ problems: [] });
    expect(await names()).toHaveLength(10);
    await expect(recordPlace(student, { mapId: "galloway", placeId: id, solved: false })).rejects.toMatchObject({ code: "NOT_FOUND" });

    ({ revision } = await getPlace(publisher, id));
    await sendPlaceBack(publisher, id, revision, "More ducks");
    expect(await getPlace(writer, id)).toMatchObject({ draftStatus: "DRAFT", reviewNote: "More ducks", visibility: "NEW" });
    ({ revision } = await getPlace(publisher, id));
    expect(await publishPlace(publisher, id, revision)).toEqual({ problems: [] });
    expect(await names()).toContain("Duck Pond");
    await recordPlace(student, { mapId: "galloway", placeId: id, solved: false });
  });

  it("keeps edits private until published, and lets them be thrown away", async () => {
    const { revision, content } = await getPlace(writer, "lodge");
    const next = await savePlaceDraft(writer, "lodge", revision, { ...content, funFact: "New fact" });
    expect((await onMap()).find((place) => place.id === "lodge")!.funFact).toBe(content.funFact);
    await discardPlaceDraft(writer, "lodge", next);
    expect((await getPlace(writer, "lodge")).content).toEqual(content);
  });

  it("refuses to overwrite someone else's change", async () => {
    const { revision, content } = await getPlace(writer, "lodge");
    const saves = await Promise.allSettled([1, 2, 3, 4].map((n) => savePlaceDraft(writer, "lodge", revision, { ...content, funFact: `${n}` })));
    expect(saves.filter((save) => save.status === "fulfilled")).toHaveLength(1);
    await expect(publishPlace(publisher, "lodge", revision)).rejects.toMatchObject({ code: "INVALID" });
  });

  it("won't put two places in the same spot, even when published together", async () => {
    const ids = [await createPlace(writer, "galloway"), await createPlace(writer, "galloway")];
    for (const [i, id] of ids.entries()) await savePlaceDraft(writer, id, 1, { ...pond, name: `Pond ${i}` });
    const results = await Promise.all(ids.map((id) => publishPlace(publisher, id, 2)));
    expect(results.map((result) => result.problems.length).toSorted()).toEqual([0, 1]);
  });

  it("hides a place without losing what players found, and checks its spot before showing it again", async () => {
    await recordPlace(student, { mapId: "galloway", placeId: "lodge", solved: true });
    await setPlaceVisible(publisher, "lodge", false);
    expect((await listCampusProgress(student))[0]).toMatchObject({ found: [], solved: [] });
    await setPlaceVisible(publisher, "lodge", true);
    expect((await listCampusProgress(student))[0]).toMatchObject({ found: ["lodge"], solved: ["lodge"] });

    await setPlaceVisible(publisher, "lodge", false);
    const id = await createPlace(writer, "galloway");
    const { x, y } = (await getPlace(writer, "lodge")).content;
    await publishPlace(publisher, id, await savePlaceDraft(writer, id, 1, { ...pond, x, y }));
    await expect(setPlaceVisible(publisher, "lodge", true)).rejects.toMatchObject({ message: expect.stringContaining("too close to Duck Pond") });
  });

  it("adds starter places as drafts to a real site, without touching edited ones", async () => {
    await db.campusPlace.deleteMany({ where: { id: { not: "lodge" } } });
    await addStarterPlaces(false);
    expect(await names()).toEqual(["The Lodge at Lakeside"]);
    expect((await listPlaces(writer))[0]!.places.filter((place) => place.visibility === "NEW")).toHaveLength(9);
  });
});

describe("photos", () => {
  it("are resized, and lose hidden details such as where they were taken", async () => {
    const original = await photoFile({ gps: true });
    expect((await sharp(await original.arrayBuffer()).metadata()).exif).toBeDefined();
    const saved = await readPhoto(writer, await savePhoto(writer, original));
    const details = await sharp(saved).metadata();
    expect(details).toMatchObject({ format: "webp", width: 1200, height: 675 });
    expect(details.exif).toBeUndefined();
    expect(Buffer.from(saved).toString("latin1")).not.toContain("Secret Person");
  });

  it("must really be photos", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>';
    for (const contents of ["<html><script>alert(1)</script></html>", svg, "\xff\xd8\xff not really", ""]) {
      await expect(savePhoto(writer, new Blob([contents]))).rejects.toMatchObject({ code: "INVALID" });
    }
    await expect(savePhoto(writer, new Blob([new Uint8Array(8 * 1024 * 1024 + 1)]))).rejects.toMatchObject({ message: expect.stringContaining("8 MB") });
    await expect(savePhoto(student, await photoFile())).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("stay hidden from players until their place is published", async () => {
    const id = await savePhoto(writer, await photoFile({ type: "png" }));
    const { revision, content } = await getPlace(writer, "lodge");
    const next = await savePlaceDraft(writer, "lodge", revision, { ...content, photo: { id, alt: "" } });
    await expect(readPhoto(student, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await publishPlace(publisher, "lodge", next)).problems).toHaveLength(1);
    const described = await savePlaceDraft(writer, "lodge", next, { ...content, photo: { id, alt: "The Lodge" } });
    await publishPlace(publisher, "lodge", described);
    expect((await readPhoto(student, id)).length).toBeGreaterThan(100);
    await setPlaceVisible(publisher, "lodge", false);
    await expect(readPhoto(student, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("are cleared out a day after nothing uses them", async () => {
    const [used, unused, fresh] = [await savePhoto(writer, await photoFile()), await savePhoto(writer, await photoFile()), await savePhoto(writer, await photoFile())];
    const { revision, content } = await getPlace(writer, "lodge");
    await savePlaceDraft(writer, "lodge", revision, { ...content, photo: { id: used, alt: "" } });
    await db.photo.updateMany({ where: { id: { in: [used, unused] } }, data: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } });
    await savePhoto(writer, await photoFile());
    const left = (await db.photo.findMany({ select: { id: true } })).map((photo) => photo.id);
    expect(left).toEqual(expect.arrayContaining([used, fresh]));
    expect(left).not.toContain(unused);
  });
});

it("keeps players out, and writers from publishing", async () => {
  for (const attempt of [() => listPlaces(student), () => getPlace(student, "lodge"), () => createPlace(student, "galloway")]) {
    await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
  for (const attempt of [() => sendPlaceBack(writer, "lodge", 1, "x"), () => setPlaceVisible(writer, "lodge", false)]) {
    await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});

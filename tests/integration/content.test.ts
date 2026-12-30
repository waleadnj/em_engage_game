import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { TrailContent } from "@/lib/trail-content";
import type { Actor } from "@/server/permissions";
import { changeRole, changeStudentStage, findPerson, listStaff } from "@/server/services/people";
import { listMissions } from "@/server/services/missions";
import { finishAttempt, getAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";
import { getSettings, setCampusEnabled, setFlightsEnabled } from "@/server/services/settings";
import { deleteStage, listStages, moveStage, saveStage } from "@/server/services/stages";
import {
  createTrail,
  discardDraft,
  getTrail,
  listTrails,
  moveTrail,
  publishTrail,
  saveDraft,
  sendBack,
  setTrailVisible,
  submitForReview,
} from "@/server/services/trails";
import { createActor, optionFor, publishedContent, resetDatabase, stageId, STUDENT_MISSION } from "./helpers";

let writer: Actor;
let publisher: Actor;
let student: Actor;
let trailId: string;
let content: TrailContent;

beforeEach(async () => {
  await resetDatabase();
  writer = await createActor("CONTENT_AUTHOR");
  publisher = await createActor("CONTENT_ADMIN");
  student = await createActor();
  ({ mission: { id: trailId }, content } = await publishedContent(STUDENT_MISSION));
});

const titles = async () => (await listMissions(student)).map((mission) => mission.title);
const audits = async () => (await db.auditLog.findMany({ orderBy: { createdAt: "asc" } })).map((entry) => entry.action);

describe("writing and publishing", () => {
  it("keeps a writer's changes private until a publisher approves them", async () => {
    const revision = await saveDraft(writer, trailId, 0, { ...content, title: "Better Trail" });
    expect(await titles()).toEqual([content.title]);
    await expect(publishTrail(writer, trailId, revision)).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(await submitForReview(writer, trailId, revision)).toEqual({ problems: [] });
    expect(await titles()).toEqual([content.title]);
    const { revision: current, openStatus } = await getTrail(publisher, trailId);
    expect(openStatus).toBe("IN_REVIEW");
    await publishTrail(publisher, trailId, current);
    expect(await titles()).toEqual(["Better Trail"]);
    expect(await audits()).toEqual(["trail_published"]);
  });

  it("creates, sends back, fixes and publishes a new trail", async () => {
    const id = await createTrail(writer);
    expect((await submitForReview(writer, id, 1)).problems.length).toBeGreaterThan(5);

    // Fresh IDs, as the editor would make.
    const copy = JSON.parse(
      JSON.stringify(content).replace(/[0-9a-f-]{36}/g, (old) => (content.stageIds.includes(old) ? old : old.replace(/^.{8}/, "abcdef01"))),
    ) as TrailContent;
    let revision = await saveDraft(writer, id, 1, { ...copy, title: "Second Trail" });
    await submitForReview(writer, id, revision);
    revision = (await getTrail(publisher, id)).revision;
    await sendBack(publisher, id, revision, "Shorter, please");
    expect(await getTrail(writer, id)).toMatchObject({ openStatus: "DRAFT", reviewNote: "Shorter, please" });

    revision = (await getTrail(publisher, id)).revision;
    expect(await publishTrail(publisher, id, revision)).toEqual({ problems: [] });
    expect(await titles()).toEqual([content.title, "Second Trail"]);
    // The family trail sits between them.
    await moveTrail(publisher, id, "up");
    await moveTrail(publisher, id, "up");
    expect(await titles()).toEqual(["Second Trail", content.title]);
  });

  it("does not publish an unfinished trail", async () => {
    const revision = await saveDraft(publisher, trailId, 0, { ...content, title: " " });
    expect((await publishTrail(publisher, trailId, revision)).problems).toEqual([{ where: "Trail details", message: "Add a title." }]);
    expect(await titles()).toEqual([content.title]);
  });

  it("refuses to overwrite someone else's save", async () => {
    const revision = await saveDraft(writer, trailId, 0, { ...content, title: "Mine" });
    await expect(saveDraft(publisher, trailId, 0, { ...content, title: "Theirs" })).rejects.toMatchObject({ code: "INVALID" });
    await saveDraft(publisher, trailId, revision, { ...content, title: "Next" });
    await expect(saveDraft(writer, trailId, revision, content)).rejects.toMatchObject({ code: "INVALID" });
    await expect(publishTrail(publisher, trailId, revision)).rejects.toMatchObject({ code: "INVALID" });
    expect((await getTrail(writer, trailId)).content.title).toBe("Next");
  });

  it("lets one of several simultaneous first saves win", async () => {
    const saves = await Promise.allSettled([1, 2, 3, 4].map((n) => saveDraft(writer, trailId, 0, { ...content, title: `T${n}` })));
    expect(saves.filter((save) => save.status === "fulfilled")).toHaveLength(1);
  });

  it("discards changes but keeps the published trail", async () => {
    const revision = await saveDraft(writer, trailId, 0, { ...content, title: "Oops" });
    expect(await discardDraft(writer, trailId, revision)).toEqual({ trailDeleted: false });
    expect((await getTrail(writer, trailId)).content.title).toBe(content.title);
    const fresh = await createTrail(writer);
    expect(await discardDraft(writer, fresh, 1)).toEqual({ trailDeleted: true });
    expect(await listTrails(writer)).toHaveLength(2);
  });
});

describe("games in progress", () => {
  it("finish on the version they started, and keep its questions and points", async () => {
    const attemptId = await startAttempt(student, STUDENT_MISSION);
    const before = await getAttempt(student, attemptId);

    const stops = content.stops.slice(0, 2).map((stop) => ({ ...stop, name: "Changed" }));
    const revision = await saveDraft(publisher, trailId, 0, { ...content, stops, finishPoints: 300 });
    await publishTrail(publisher, trailId, revision);

    expect(await getAttempt(student, attemptId)).toEqual(before);
    for (const { question } of before.stops) {
      await submitAnswer(student, { attemptId, questionId: question.id, optionId: await optionFor(question.id, true) });
    }
    expect(await finishAttempt(student, attemptId)).toMatchObject({ score: 5, total: 5, points: { finish: 50, answers: 100 } });

    const again = await getAttempt(student, await startAttempt(student, STUDENT_MISSION));
    expect(again.stops.map((stop) => stop.name)).toEqual(["Changed", "Changed"]);
    expect(again.replay).toBe(true);
  });

  it("cannot start once a trail is hidden", async () => {
    await setTrailVisible(publisher, trailId, false);
    await expect(startAttempt(student, STUDENT_MISSION)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await setTrailVisible(publisher, trailId, true);
    expect(await titles()).toHaveLength(1);
  });
});

describe("stages", () => {
  it("can be added, renamed, ordered and deleted", async () => {
    await saveStage(publisher, { name: "Curious", description: "Just looking." });
    const id = await stageId("Curious");
    await moveStage(publisher, id, "up");
    expect((await listStages(writer)).map((stage) => stage.name)).toEqual(["Discover", "Explore", "Experience", "Curious", "Belong"]);
    await saveStage(publisher, { id, name: "Wondering", description: "Just looking." });
    await deleteStage(publisher, id);
    expect(await listStages(writer)).toHaveLength(4);
    expect(await audits()).toEqual(["stage_created", "stage_updated", "stage_deleted"]);
  });

  it("cannot be deleted while in use, or share a name", async () => {
    await expect(deleteStage(publisher, await stageId("Discover"))).rejects.toMatchObject({ code: "INVALID" });
    await expect(saveStage(publisher, { name: "explore", description: "x" })).rejects.toMatchObject({ code: "INVALID" });
  });
});

it("flights start on, and a publisher can switch them for the whole site", async () => {
  expect(await getSettings()).toMatchObject({ flightsEnabled: true });
  await setFlightsEnabled(publisher, false);
  expect(await getSettings()).toMatchObject({ flightsEnabled: false });
  await setFlightsEnabled(publisher, true);
  expect(await getSettings()).toMatchObject({ flightsEnabled: true });
  expect(await audits()).toEqual(["flights_turned_off", "flights_turned_on"]);
});

describe("who can do what", () => {
  it.each(["STUDENT", "PARENT", "COUNSELOR"] as const)("%s cannot see or change content", async (role) => {
    const actor = await createActor(role);
    for (const attempt of [
      () => listTrails(actor),
      () => getTrail(actor, trailId),
      () => createTrail(actor),
      () => saveDraft(actor, trailId, 0, content),
      () => listStages(actor),
    ]) {
      await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("writers cannot publish, hide, reorder, edit stages, change settings or manage people", async () => {
    const id = await stageId("Discover");
    for (const attempt of [
      () => publishTrail(writer, trailId, 1),
      () => sendBack(writer, trailId, 1, "x"),
      () => setTrailVisible(writer, trailId, false),
      () => moveTrail(writer, trailId, "up"),
      () => saveStage(writer, { id, name: "x", description: "x" }),
      () => deleteStage(writer, id),
      () => moveStage(writer, id, "up"),
      () => setFlightsEnabled(writer, false),
      () => setCampusEnabled(writer, false),
      () => listStaff(writer),
    ]) {
      await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("only administrators manage people, and never themselves", async () => {
    const admin = await createActor("SYSTEM_ADMIN");
    for (const attempt of [
      () => findPerson(publisher, "x@example.test"),
      () => changeRole(publisher, publisher.id, "SYSTEM_ADMIN"),
      () => changeStudentStage(publisher, student.id, "x"),
    ]) {
      await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    await expect(changeRole(admin, admin.id, "STUDENT")).rejects.toMatchObject({ code: "INVALID" });
    await changeStudentStage(admin, student.id, await stageId("Explore"));
    await changeRole(admin, student.id, "CONTENT_AUTHOR");
    expect((await findPerson(admin, `${student.id}@example.test`))?.role).toBe("CONTENT_AUTHOR");
    expect(await audits()).toEqual(["student_stage_changed", "role_granted"]);
  });
});

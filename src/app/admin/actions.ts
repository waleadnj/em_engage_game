"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Role } from "@/lib/roles";
import { placeContentSchema } from "@/lib/place-content";
import { trailContentSchema } from "@/lib/trail-content";
import { badgeSchema,
  contactEmailSchema,
  directionSchema,
  idSchema,
  levelSchema,
  slugSchema,
  stageSchema,
} from "@/lib/validation";
import { runAction, type ActionResult } from "@/server/run-action";
import { changeRole, changeStudentStage, createResetLink, removePerson, resetPlayerName } from "@/server/services/people";
import { deleteBadge, deleteLevel, saveBadge, saveLevel, setBadgeRetired } from "@/server/services/rewards";
import { setAccessibilityEmail, setCampusEnabled, setContactEmail, setFlightsEnabled } from "@/server/services/settings";
import { savePhoto } from "@/server/services/photos";
import {
  createPlace,
  discardPlaceDraft,
  publishPlace,
  savePlaceDraft,
  sendPlaceBack,
  setPlaceVisible,
  submitPlace,
} from "@/server/services/places";
import { deleteStage, moveStage, saveStage } from "@/server/services/stages";
import {
  createTrail,
  discardDraft,
  moveTrail,
  publishTrail,
  saveDraft,
  sendBack,
  setTrailVisible,
  submitForReview,
} from "@/server/services/trails";

const versionSchema = z.object({ id: idSchema, revision: z.number().int().min(0) });

// ---------- Called by the trail editor ----------

export async function saveTrailDraft(input: unknown) {
  const schema = versionSchema.extend({ content: trailContentSchema });
  return runAction("save-trail", schema, input, (actor, { id, revision, content }) => saveDraft(actor, id, revision, content));
}

export async function submitTrail(input: unknown) {
  return runAction("submit-trail", versionSchema, input, (actor, { id, revision }) => submitForReview(actor, id, revision));
}

export async function publish(input: unknown) {
  return runAction("publish-trail", versionSchema, input, (actor, { id, revision }) => publishTrail(actor, id, revision));
}

export async function returnTrail(input: unknown) {
  const note = z.string().trim().min(1, "Say what needs to change.").max(500, "Use 500 characters or fewer.");
  return runAction("return-trail", versionSchema.extend({ note }), input, async (actor, { id, revision, note }) => {
    await sendBack(actor, id, revision, note);
    return null;
  });
}

export async function discard(input: unknown) {
  return runAction("discard-draft", versionSchema, input, (actor, { id, revision }) => discardDraft(actor, id, revision));
}

// ---------- Called by the place editor ----------

const placeVersionSchema = z.object({ id: slugSchema, revision: z.number().int().min(1) });

export async function savePlaceText(input: unknown) {
  const schema = placeVersionSchema.extend({ content: placeContentSchema });
  return runAction("save-place", schema, input, (actor, { id, revision, content }) => savePlaceDraft(actor, id, revision, content));
}

export async function sendPlaceForReview(input: unknown) {
  return runAction("submit-place", placeVersionSchema, input, (actor, { id, revision }) => submitPlace(actor, id, revision));
}

export async function publishPlaceDraft(input: unknown) {
  return runAction("publish-place", placeVersionSchema, input, (actor, { id, revision }) => publishPlace(actor, id, revision));
}

export async function returnPlace(input: unknown) {
  const note = z.string().trim().min(1, "Say what needs to change.").max(500, "Use 500 characters or fewer.");
  return runAction("return-place", placeVersionSchema.extend({ note }), input, async (actor, { id, revision, note }) => {
    await sendPlaceBack(actor, id, revision, note);
    return null;
  });
}

export async function discardPlace(input: unknown) {
  return runAction("discard-place", placeVersionSchema, input, async (actor, { id, revision }) => {
    await discardPlaceDraft(actor, id, revision);
    return null;
  });
}

export async function uploadPhoto(form: FormData) {
  return runAction("upload-photo", z.instanceof(Blob, { error: "Choose a photo first." }), form.get("photo"), savePhoto);
}

// ---------- Ordinary forms ----------

export type FormState = { ok: boolean; message: string } | null;

function toState(result: ActionResult<unknown>, success: string): FormState {
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/admin", "layout");
  return { ok: true, message: success };
}

export async function addTrail(): Promise<FormState> {
  const result = await runAction("create-trail", z.undefined(), undefined, (actor) => createTrail(actor));
  if (!result.ok) return toState(result, "");
  redirect(`/admin/trails/${result.data}`);
}

export async function moveTrailForm(_: FormState, form: FormData) {
  const schema = z.object({ id: idSchema, direction: directionSchema });
  const result = await runAction("move-trail", schema, Object.fromEntries(form), (actor, { id, direction }) =>
    moveTrail(actor, id, direction),
  );
  return toState(result, "Moved.");
}

export async function addPlaceForm(_: FormState, form: FormData): Promise<FormState> {
  const result = await runAction("create-place", slugSchema, form.get("mapId"), createPlace);
  if (!result.ok) return toState(result, "");
  redirect(`/admin/places/${result.data}`);
}

export async function setPlaceVisibleForm(_: FormState, form: FormData) {
  const schema = z.object({ id: slugSchema, visible: z.enum(["yes", "no"]) });
  const result = await runAction("show-place", schema, Object.fromEntries(form), (actor, { id, visible }) =>
    setPlaceVisible(actor, id, visible === "yes"),
  );
  return toState(result, "Saved.");
}

export async function setVisibleForm(_: FormState, form: FormData) {
  const schema = z.object({ id: idSchema, visible: z.enum(["yes", "no"]) });
  const result = await runAction("show-trail", schema, Object.fromEntries(form), (actor, { id, visible }) =>
    setTrailVisible(actor, id, visible === "yes"),
  );
  return toState(result, "Saved.");
}

export async function saveStageForm(_: FormState, form: FormData) {
  const input = { id: form.get("id") ?? undefined, name: form.get("name"), description: form.get("description") };
  return toState(await runAction("save-stage", stageSchema, input, saveStage), "Saved.");
}

export async function deleteStageForm(_: FormState, form: FormData) {
  return toState(await runAction("delete-stage", idSchema, form.get("id"), deleteStage), "Deleted.");
}

export async function moveStageForm(_: FormState, form: FormData) {
  const schema = z.object({ id: idSchema, direction: directionSchema });
  const result = await runAction("move-stage", schema, Object.fromEntries(form), (actor, { id, direction }) =>
    moveStage(actor, id, direction),
  );
  return toState(result, "Moved.");
}

export async function setFlightsForm(_: FormState, form: FormData) {
  const result = await runAction("set-flights", z.enum(["on", "off"]), form.get("flights"), (actor, flights) =>
    setFlightsEnabled(actor, flights === "on"),
  );
  return toState(result, "Saved.");
}

export async function setCampusForm(_: FormState, form: FormData) {
  const result = await runAction("set-campus", z.enum(["on", "off"]), form.get("campus"), (actor, campus) =>
    setCampusEnabled(actor, campus === "on"),
  );
  return toState(result, "Saved.");
}

export async function setContactForm(_: FormState, form: FormData) {
  return toState(await runAction("set-contact", contactEmailSchema, form.get("contactEmail"), setContactEmail), "Saved.");
}

export async function setAccessibilityContactForm(_: FormState, form: FormData) {
  const email = form.get("accessibilityEmail");
  return toState(await runAction("set-accessibility-contact", contactEmailSchema, email, setAccessibilityEmail), "Saved.");
}

export async function saveBadgeForm(_: FormState, form: FormData): Promise<FormState> {
  const result = await runAction("save-badge", badgeSchema, Object.fromEntries(form), saveBadge);
  if (!result.ok) return toState(result, "");
  const { awarded } = result.data;
  return toState(result, awarded === 0 ? "Saved." : `Saved, and given to ${awarded} ${awarded === 1 ? "player" : "players"} who already earned it.`);
}

export async function retireBadgeForm(_: FormState, form: FormData) {
  const schema = z.object({ id: idSchema, retired: z.enum(["yes", "no"]) });
  const result = await runAction("retire-badge", schema, Object.fromEntries(form), (actor, { id, retired }) =>
    setBadgeRetired(actor, id, retired === "yes"),
  );
  return toState(result, "Saved.");
}

export async function deleteBadgeForm(_: FormState, form: FormData) {
  return toState(await runAction("delete-badge", idSchema, form.get("id"), deleteBadge), "Deleted.");
}

export async function saveLevelForm(_: FormState, form: FormData) {
  return toState(await runAction("save-level", levelSchema, Object.fromEntries(form), saveLevel), "Saved.");
}

export async function deleteLevelForm(_: FormState, form: FormData) {
  return toState(await runAction("delete-level", idSchema, form.get("id"), deleteLevel), "Deleted.");
}

// User IDs come from the sign-in library and aren't UUIDs.
const userId = z.string().min(1).max(64);

export async function changeRoleForm(_: FormState, form: FormData) {
  const schema = z.object({ userId, role: z.enum(Role) });
  const result = await runAction("change-role", schema, Object.fromEntries(form), (actor, input) =>
    changeRole(actor, input.userId, input.role),
  );
  return toState(result, "Role saved.");
}

export async function changeStageForm(_: FormState, form: FormData) {
  const schema = z.object({ userId, stageId: idSchema });
  const result = await runAction("change-stage", schema, Object.fromEntries(form), (actor, input) =>
    changeStudentStage(actor, input.userId, input.stageId),
  );
  return toState(result, "Stage saved.");
}

export async function resetNameForm(_: FormState, form: FormData) {
  return toState(await runAction("reset-name", userId, form.get("userId"), resetPlayerName), "Name reset.");
}

/** The message is the link itself. */
export async function createResetLinkForm(_: FormState, form: FormData): Promise<FormState> {
  const result = await runAction("reset-link", userId, form.get("userId"), createResetLink);
  return result.ok ? { ok: true, message: result.data } : toState(result, "");
}

export async function removePersonForm(_: FormState, form: FormData): Promise<FormState> {
  const schema = z.object({ userId, confirmEmail: z.string().max(254) });
  const result = await runAction("remove-person", schema, Object.fromEntries(form), (actor, input) =>
    removePerson(actor, input.userId, input.confirmEmail),
  );
  if (!result.ok) return toState(result, "");
  // The email is no longer known, so leave it out of the address too.
  redirect("/admin/people?done=removed");
}

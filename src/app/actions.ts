"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { answerSchema, attemptIdSchema, onboardingSchema, placeSchema, profileSchema, slugSchema } from "@/lib/validation";
import { auth } from "@/server/auth";
import { runAction as run } from "@/server/run-action";
import { completeOnboarding } from "@/server/services/onboarding";
import { recordPlace, resetPlaces } from "@/server/services/campus";
import { saveProfile } from "@/server/services/profile";
import { finishAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";

export async function answerQuestion(input: unknown) {
  return run("answer", answerSchema, input, submitAnswer);
}

export async function finishQuiz(attemptId: unknown) {
  return run("finish", attemptIdSchema, attemptId, finishAttempt);
}

export async function savePlace(input: unknown) {
  return run("place", placeSchema, input, recordPlace);
}

export async function resetCampus(mapId: unknown) {
  return run("reset-campus", slugSchema, mapId, resetPlaces);
}

export type FormState = { message: string } | null;

export async function startMission(_: FormState, form: FormData): Promise<FormState> {
  const result = await run("start", slugSchema, form.get("slug"), startAttempt);
  if (!result.ok) return { message: result.message };
  redirect(`/play/${result.data}`);
}

export async function saveOnboarding(_: FormState, form: FormData): Promise<FormState> {
  const input = {
    graduationYear: form.get("graduationYear"),
    interests: form.getAll("interests"),
    leaderboardOptIn: form.get("leaderboardOptIn"),
    consent: form.get("consent"),
  };
  const result = await run("onboarding", onboardingSchema(), input, completeOnboarding);
  if (!result.ok) return { message: result.message };
  // The header gains its menu once onboarding is done.
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export type SavedState = { ok: boolean; message: string } | null;

export async function saveSettings(_: SavedState, form: FormData): Promise<SavedState> {
  const input = {
    name: form.get("name"),
    graduationYear: form.get("graduationYear"),
    interests: form.getAll("interests"),
    leaderboardOptIn: form.get("leaderboardOptIn"),
  };
  const result = await run("profile", profileSchema(), input, saveProfile);
  if (!result.ok) return { ok: false, message: result.message };
  // The header shows the display name.
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

export async function signOut() {
  await auth().api.signOut({ headers: await headers() });
  redirect("/");
}

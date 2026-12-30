"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { answerSchema, attemptIdSchema, onboardingSchema, slugSchema } from "@/lib/validation";
import { auth } from "@/server/auth";
import { runAction as run } from "@/server/run-action";
import { completeOnboarding } from "@/server/services/onboarding";
import { finishAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";

export async function answerQuestion(input: unknown) {
  return run("answer", answerSchema, input, submitAnswer);
}

export async function finishQuiz(attemptId: unknown) {
  return run("finish", attemptIdSchema, attemptId, finishAttempt);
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
    consent: form.get("consent"),
  };
  const result = await run("onboarding", onboardingSchema(), input, completeOnboarding);
  if (!result.ok) return { message: result.message };
  redirect("/dashboard");
}

export async function signOut() {
  await auth().api.signOut({ headers: await headers() });
  redirect("/");
}

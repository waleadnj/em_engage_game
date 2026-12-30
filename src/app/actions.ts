"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import { answerSchema, attemptIdSchema, onboardingSchema, slugSchema } from "@/lib/validation";
import { auth } from "@/server/auth";
import type { Actor } from "@/server/permissions";
import { enforceRateLimit } from "@/server/rate-limit";
import { completeOnboarding } from "@/server/services/onboarding";
import { finishAttempt, startAttempt, submitAnswer } from "@/server/services/quiz";
import { getActor } from "@/server/session";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** Everything a browser can trigger goes through here: sign-in, rate limit, validation, safe errors. */
async function run<S extends z.ZodType, T>(
  name: string,
  schema: S,
  input: unknown,
  work: (actor: Actor, input: z.output<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) throw new AppError("UNAUTHENTICATED", "You've been signed out. Sign in to carry on.");
    await enforceRateLimit(actor.id, name, 40, 60);
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      throw new AppError("INVALID", parsed.error.issues[0]?.message ?? "Please check your answers.");
    }
    return { ok: true, data: await work(actor, parsed.data) };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, message: error.message };
    log.error("action_failed", error, { action: name });
    return { ok: false, message: "Something went wrong on our side. Your progress is saved. Please try again." };
  }
}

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

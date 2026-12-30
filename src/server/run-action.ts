import "server-only";
import type { z } from "zod";
import { AppError } from "@/lib/errors";
import { log } from "@/lib/log";
import type { Actor } from "@/server/permissions";
import { enforceRateLimit } from "@/server/rate-limit";
import { getActor } from "@/server/session";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** Everything a browser can trigger goes through here: sign-in, rate limit, validation, safe errors. */
export async function runAction<S extends z.ZodType, T>(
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

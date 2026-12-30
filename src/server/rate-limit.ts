import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";

/** Counts in one statement, so simultaneous requests cannot slip past the limit. */
export async function enforceRateLimit(userId: string, action: string, max: number, windowSeconds: number) {
  const key = `app:${action}:${userId}`;
  const now = Date.now();
  const windowStart = now - windowSeconds * 1000;
  // lastRequest holds the start of the current window for these keys.
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."lastRequest" < ${windowStart} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN "RateLimit"."lastRequest" < ${windowStart} THEN ${now} ELSE "RateLimit"."lastRequest" END
    RETURNING "count"`;
  if ((rows[0]?.count ?? 0) > max) {
    throw new AppError("RATE_LIMITED", "That was a lot of requests. Wait a minute, then try again.");
  }
}

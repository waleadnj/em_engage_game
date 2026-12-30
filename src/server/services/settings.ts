import { db } from "@/lib/db";
import { recordAudit } from "@/server/audit";
import { requirePermission, type Actor } from "@/server/permissions";

const ROW = { id: 1 };

/** Site-wide choices. Safe for anyone to read. */
export async function getSettings(): Promise<{ flightsEnabled: boolean }> {
  const row = await db.siteSettings.findUnique({ where: ROW });
  return { flightsEnabled: row?.flightsEnabled ?? true };
}

export async function setFlightsEnabled(actor: Actor, flightsEnabled: boolean) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    await tx.siteSettings.upsert({ where: ROW, create: { ...ROW, flightsEnabled }, update: { flightsEnabled } });
    await recordAudit(
      tx,
      actor,
      flightsEnabled ? "flights_turned_on" : "flights_turned_off",
      { type: "SiteSettings", id: "1" },
      "Flights between stops",
    );
  });
}

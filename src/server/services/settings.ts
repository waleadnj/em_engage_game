import { db } from "@/lib/db";
import { recordAudit } from "@/server/audit";
import { requirePermission, type Actor } from "@/server/permissions";

const ROW = { id: 1 };

/** Site-wide choices. Safe for anyone to read. */
export async function getSettings() {
  const row = await db.siteSettings.findUnique({ where: ROW });
  return {
    flightsEnabled: row?.flightsEnabled ?? true,
    campusEnabled: row?.campusEnabled ?? true,
    contactEmail: row?.contactEmail ?? null,
    accessibilityEmail: row?.accessibilityEmail ?? null,
  };
}

/** An empty address removes the contact line. */
export async function setContactEmail(actor: Actor, email: string) {
  requirePermission(actor, "content:publish");
  const contactEmail = email || null;
  await db.$transaction(async (tx) => {
    await tx.siteSettings.upsert({ where: ROW, create: { ...ROW, contactEmail }, update: { contactEmail } });
    await recordAudit(tx, actor, "contact_email_changed", { type: "SiteSettings", id: "1" }, "Privacy contact");
  });
}

export async function setAccessibilityEmail(actor: Actor, email: string) {
  requirePermission(actor, "content:publish");
  const accessibilityEmail = email || null;
  await db.$transaction(async (tx) => {
    await tx.siteSettings.upsert({ where: ROW, create: { ...ROW, accessibilityEmail }, update: { accessibilityEmail } });
    await recordAudit(tx, actor, "contact_email_changed", { type: "SiteSettings", id: "1" }, "Accessibility contact");
  });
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

export async function setCampusEnabled(actor: Actor, campusEnabled: boolean) {
  requirePermission(actor, "content:publish");
  await db.$transaction(async (tx) => {
    await tx.siteSettings.upsert({ where: ROW, create: { ...ROW, campusEnabled }, update: { campusEnabled } });
    await recordAudit(tx, actor, campusEnabled ? "campus_turned_on" : "campus_turned_off", { type: "SiteSettings", id: "1" }, "Campus map");
  });
}

import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import { homePath, type Actor } from "@/server/permissions";

/** The signed-in person, read fresh from the database on every request. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, status: true, onboardedAt: true },
  });
  if (!user || user.status !== "ACTIVE") return null;
  return { id: user.id, name: user.name, role: user.role, onboarded: user.onboardedAt !== null };
});

export async function requireActor(): Promise<Actor> {
  return (await getActor()) ?? redirect("/sign-in");
}

/** For game pages: a participant who has finished onboarding. Everyone else goes to their own home. */
export async function requirePlayer(): Promise<Actor> {
  const actor = await requireActor();
  if (homePath(actor) !== "/dashboard") redirect(homePath(actor));
  return actor;
}

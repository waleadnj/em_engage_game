import { redirect } from "next/navigation";
import { homePath } from "@/server/permissions";
import { requireActor } from "@/server/session";

/** Where sign-in lands: sends each person to their own home. */
export default async function StartPage() {
  redirect(homePath(await requireActor()));
}

import Link from "next/link";
import { signOut } from "@/app/actions";
import { PlayerNav } from "@/components/player-nav";
import { homePath } from "@/server/permissions";
import { getSettings } from "@/server/services/settings";
import { getActor } from "@/server/session";

export async function SiteHeader() {
  const [actor, { campusEnabled }] = await Promise.all([getActor(), getSettings()]);
  return (
    <header className=" bg-black text-white">
      <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href={actor ? "/start" : "/"} className="flex min-h-11 items-center font-game text-lg leading-none text-sun">
          Osprey Quest
        </Link>
        {actor ? (
          <form action={signOut} className="flex min-w-0 items-center gap-4">
            <span className="hidden truncate text-sm text-muted sm:block">{actor.name}</span>
            <button className="min-h-11 shrink-0 cursor-pointer px-2 text-sm font-semibold underline-offset-4 hover:underline">
              Sign out
            </button>
          </form>
        ) : (
          <Link href="/sign-in" className="flex min-h-11 items-center px-2 text-sm font-semibold underline-offset-4 hover:underline">
            Sign in
          </Link>
        )}
      </div>
      {actor && homePath(actor) === "/dashboard" && <PlayerNav isStudent={actor.role === "STUDENT"} hasCampus={campusEnabled} />}
    </header>
  );
}

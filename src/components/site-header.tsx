import Link from "next/link";
import { signOut } from "@/app/actions";
import { homePath } from "@/server/permissions";
import { getActor } from "@/server/session";

export async function SiteHeader() {
  const actor = await getActor();
  return (
    <header className="on-pine bg-pine text-white">
      <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href={actor ? homePath(actor) : "/"} className="flex items-center gap-2.5 font-display text-lg font-bold">
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
            <path d="M6 21V3l13 5.5L6 14" className="fill-blaze stroke-blaze" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          College Quest
        </Link>
        {actor ? (
          <form action={signOut} className="flex min-w-0 items-center gap-4">
            <span className="hidden truncate text-sm text-sage sm:block">{actor.name}</span>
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
    </header>
  );
}

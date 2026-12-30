import Link from "next/link";
import { redirect } from "next/navigation";
import { TrailMap } from "@/components/trail-map";
import { homePath } from "@/server/permissions";
import { getActor } from "@/server/session";

export default async function LandingPage() {
  const actor = await getActor();
  if (actor) redirect(homePath(actor));
  return (
    <>
      <section className="on-pine bg-pine text-white">
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 py-12 sm:py-16 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <h1 className="text-4xl sm:text-5xl">Find your way around college before you get there</h1>
            <p className="mt-4 max-w-prose text-lg leading-relaxed text-sage">
              Follow short trails, test what you know, and pick up the things nobody tells you. Most take about three
              minutes.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/sign-up" className="btn">
                Create account
              </Link>
              <Link href="/sign-in" className="flex min-h-11 items-center font-semibold underline underline-offset-4">
                I already have one
              </Link>
            </div>
          </div>
          <TrailMap stops={["correct", "correct", "current", "ahead", "ahead"]} names={["Library", "Lecture hall", "The quad", "Studio", "Stadium"]} />
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-3">
        <div>
          <h2>Play at your pace</h2>
          <p className="mt-2 leading-relaxed text-moss">No timers. Stop in the middle and pick up where you left off.</p>
        </div>
        <div>
          <h2>It&apos;s only for fun</h2>
          <p className="mt-2 leading-relaxed text-moss">
            Points and badges never affect admission, scholarships or financial aid.
          </p>
        </div>
        <div>
          <h2>Your activity is private</h2>
          <p className="mt-2 leading-relaxed text-moss">
            Other players can&apos;t see it, and neither can parents.{" "}
            <Link href="/privacy" className="link">
              See what we collect
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

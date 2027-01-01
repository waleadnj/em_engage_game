import Link from "next/link";
import { redirect } from "next/navigation";
import { GameScene } from "@/components/scene/game-scene";
import { homePath } from "@/server/permissions";
import { getSettings } from "@/server/services/settings";
import { getActor } from "@/server/session";

export default async function TitleScreen() {
  const actor = await getActor();
  if (actor) redirect(homePath(actor));
  const { flightsEnabled } = await getSettings();
  return (
    <>
      <section className="relative">
        <GameScene altitude={0.64} className="h-[max(30rem,calc(100dvh-9rem))]" />
        <div className="absolute inset-0 grid content-between justify-items-center px-5 pt-[7vh] pb-12 text-center">
          {/* Never wider than the screen, however far someone zooms in. */}
          <h1 className="text-[length:min(24vw,clamp(6rem,min(18vw,24vh),12rem))]">
            <span className="logotype block">Osprey </span>
            <span className="logotype -mt-[0.22em] block">Quest</span>
          </h1>
          <div className="grid justify-items-center gap-4">
            <Link href="/sign-up" className="rounded-full bg-black/70 px-6 py-2 font-game text-3xl text-white hover:text-sun">
              <span className="animate-start">Press start</span>
            </Link>
            <p className="flex flex-wrap justify-center gap-x-6 gap-y-2 rounded-full bg-black/70 px-5 py-2.5">
              <Link href="/sign-up" className="link">
                Create account
              </Link>
              <Link href="/sign-in" className="link">
                Continue your quest
              </Link>
            </p>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-2xl px-5 py-12 text-lg leading-relaxed">
        <p>
          Fly from nest to nest{flightsEnabled && ", catch fish on the way,"} and answer a question at each stop. You&apos;ll pick
          up how college really works on the way. Most trails take about three minutes, and there&apos;s no timer.
        </p>
        <p className="mt-4 text-muted">
          Points and badges are only for fun. They never affect admission, scholarships or financial aid. Your activity stays
          private unless you choose to join the leaderboard.{" "}
          <Link href="/privacy" className="link">
            See what we collect
          </Link>
        </p>
      </section>
    </>
  );
}

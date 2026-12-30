import Link from "next/link";
import { listMissions } from "@/server/services/missions";
import { getProgress } from "@/server/services/progress";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Your quest" };

const ACTION = { NOT_STARTED: "Start the trail", IN_PROGRESS: "Carry on", COMPLETED: "Practice again" };

export default async function DashboardPage() {
  const actor = await requirePlayer();
  const [progress, missions] = await Promise.all([getProgress(actor), listMissions(actor)]);
  return (
    <>
      <section className="bg-pine text-white">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:grid-cols-[1fr_1.1fr] sm:items-end sm:py-12">
          <div>
            <p className="text-sage">Hi, {actor.name}{progress.stage && `. You're in the ${progress.stage} stage.`}</p>
            <h1 className="mt-1">
              Level {progress.level.number}: {progress.level.name}
            </h1>
          </div>
          <div>
            <p className="flex items-baseline justify-between gap-4">
              <span className="font-display text-2xl font-bold text-blaze">{progress.points} points</span>
              {progress.next && (
                <span className="text-right text-sage">
                  {progress.next.pointsToGo} to {progress.next.name}
                </span>
              )}
            </p>
            {progress.next ? (
              <div
                role="progressbar"
                aria-label={`Progress to ${progress.next.name}`}
                aria-valuenow={progress.next.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-3 overflow-hidden rounded-full bg-white/20"
              >
                <div className="h-full rounded-full bg-blaze" style={{ width: `${progress.next.percent}%` }} />
              </div>
            ) : (
              <p className="text-sage">You&apos;ve reached the top level.</p>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="missions">
          <h2 id="missions">Your trails</h2>
          {missions.length === 0 && <p className="mt-4 text-moss">Nothing open right now. Check back soon.</p>}
          <ul className="mt-4 grid gap-4">
            {missions.map((mission) => (
              <li key={mission.slug} className="panel p-6">
                <h3 className="text-2xl font-bold">{mission.title}</h3>
                <p className="mt-2 leading-relaxed text-moss">{mission.description}</p>
                <p className="mt-3 text-sm font-semibold">
                  About {mission.estimatedMinutes} minutes,{" "}
                  {mission.state === "COMPLETED" ? "completed" : `${mission.pointValue} points`}
                </p>
                <Link
                  href={`/missions/${mission.slug}`}
                  className={`mt-5 ${mission.state === "COMPLETED" ? "btn-quiet" : "btn"}`}
                >
                  {ACTION[mission.state]}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="badges">
          <h2 id="badges">Badges</h2>
          <ul className="mt-4 grid gap-3">
            {progress.badges.map((badge) => (
              <li
                key={badge.id}
                className={`flex items-start gap-4 rounded-2xl p-4 ${badge.earned ? "bg-sage" : "border border-dashed border-moss"}`}
              >
                <svg viewBox="0 0 40 40" className="size-11 shrink-0" aria-hidden="true">
                  <path
                    d="M20 3L35 11V26L20 37L5 26V11Z"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    className={badge.earned ? "fill-blaze stroke-pine" : "fill-none stroke-moss"}
                  />
                  {badge.earned && (
                    <path d="M13 20L18 25L27 15" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-pine" />
                  )}
                </svg>
                <div>
                  <h3 className="font-bold">
                    {badge.name}
                    <span className="font-body text-sm font-medium text-moss"> {badge.earned ? "Earned" : "To earn"}</span>
                  </h3>
                  <p className="text-sm leading-relaxed text-moss">{badge.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

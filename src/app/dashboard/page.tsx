import Link from "next/link";
import { PixelScene } from "@/components/scene/pixel-scene";
import { listMissions } from "@/server/services/missions";
import { getProgress } from "@/server/services/progress";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Your quest" };

const ACTION = { NOT_STARTED: "Start the trail", IN_PROGRESS: "Carry on", COMPLETED: "Practice again" };

/** Blocks in the level meter. */
const METER = 20;

export default async function DashboardPage() {
  const actor = await requirePlayer();
  const [progress, missions] = await Promise.all([getProgress(actor), listMissions(actor)]);
  return (
    <>
      <div className="relative">
        <PixelScene className="h-40 sm:h-56" />
        <p className="outlined absolute inset-x-0 top-0 mx-auto max-w-5xl px-5 pt-3 font-game text-2xl leading-none text-white">
          Hi, {actor.name}
          {progress.stage && `. You're in the ${progress.stage} stage.`}
        </p>
      </div>

      <section className="bg-black">
        <div className="mx-auto grid max-w-5xl gap-x-10 gap-y-4 px-5 py-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <h1>
            Level {progress.level.number}: <span className="text-sun">{progress.level.name}</span>
          </h1>
          <div>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-game text-2xl leading-none">
              <span>{progress.points} points</span>
              {progress.next && (
                <span className="text-sky">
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
                className="mt-2 flex gap-1 border-3 border-white p-1"
              >
                {Array.from({ length: METER }, (_, index) => (
                  <span
                    key={index}
                    className={`h-4 flex-1 ${index < (progress.next!.percent / 100) * METER ? "bg-sun" : "bg-navy"}`}
                  />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-muted">You&apos;ve reached the top level.</p>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-5xl gap-12 px-5 py-10 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="missions">
          <h2 id="missions">Choose a trail</h2>
          {missions.length === 0 && <p className="mt-4 text-lg text-muted">Nothing open right now. Check back soon.</p>}
          <ul className="mt-5 grid gap-7">
            {missions.map((mission) => (
              <li key={mission.slug} className="panel p-5 sm:p-6">
                <h3 className="text-3xl text-sun sm:text-4xl">{mission.title}</h3>
                <p className="mt-3 text-lg leading-relaxed">{mission.description}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link href={`/missions/${mission.slug}`} className={mission.state === "COMPLETED" ? "btn-quiet" : "btn"}>
                    {ACTION[mission.state]}
                  </Link>
                  <p className="font-game text-2xl leading-none text-sky">
                    {mission.stopCount} stops, {mission.estimatedMinutes} min,{" "}
                    {mission.state === "COMPLETED" ? "cleared" : `${mission.pointValue} points`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="badges">
          <h2 id="badges">Badges</h2>
          <ul className="mt-5 grid gap-5">
            {progress.badges.map((badge) => (
              <li key={badge.id} className="flex items-start gap-4">
                <BadgeIcon earned={badge.earned} />
                <div>
                  <h3 className="text-2xl">
                    {badge.name} <span className={badge.earned ? "text-good" : "text-sky"}>{badge.earned ? "Earned" : "To earn"}</span>
                  </h3>
                  <p className="mt-1 leading-relaxed text-muted">{badge.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function BadgeIcon({ earned }: { earned: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="size-14 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M4 0h8v1h2v1h1v2h1v8h-1v2h-1v1h-2v1H4v-1H2v-1H1v-2H0V4h1V2h1V1h2z" fill={earned ? "#000000" : "#0069aa"} />
      <path d="M4 1h8v1h2v2h1v8h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2z" fill={earned ? "#ffc423" : "#002a5c"} />
      {earned ? (
        <>
          <path d="M4 1h8v1H4zM2 2h2v2H2z" fill="#ffffff" />
          <path d="M7 3h2v2h1v1h3v2h-1v1h-1v3h-2v-1H7v1H5V9H4V8H3V6h3V5h1z" fill="#e36e1e" />
        </>
      ) : (
        <path d="M5 4h1V3h4v1h1v3h-1v1H9v2H7V7h1V6h1V5H7v1H5zM7 11h2v2H7z" fill="#79bde9" />
      )}
    </svg>
  );
}

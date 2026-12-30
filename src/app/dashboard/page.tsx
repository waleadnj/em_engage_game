import Link from "next/link";
import { GameScene } from "@/components/scene/game-scene";
import { listMissions } from "@/server/services/missions";
import { getProgress } from "@/server/services/progress";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Your quest" };

const ACTION = { NOT_STARTED: "Start the trail", IN_PROGRESS: "Carry on", COMPLETED: "Play again" };

/** Blocks in the level meter. */
const METER = 20;

export default async function DashboardPage() {
  const actor = await requirePlayer();
  const [progress, missions] = await Promise.all([getProgress(actor), listMissions(actor)]);
  return (
    <>
      <div className="relative">
        <GameScene className="h-40 sm:h-56" />
        <p className="outlined absolute inset-x-0 top-0 mx-auto max-w-5xl px-5 pt-3 font-game text-lg leading-none text-white">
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
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 font-game text-lg leading-none">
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
                className="mt-2 flex gap-1 rounded-full border-2 border-white p-1"
              >
                {Array.from({ length: METER }, (_, index) => (
                  <span
                    key={index}
                    className={`h-3 flex-1 rounded-full ${index < (progress.next!.percent / 100) * METER ? "bg-sun" : "bg-navy"}`}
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
                <h3 className="text-2xl text-sun sm:text-3xl">{mission.title}</h3>
                <p className="mt-3 text-lg leading-relaxed">{mission.description}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <Link href={`/missions/${mission.slug}`} className={mission.state === "COMPLETED" ? "btn-quiet" : "btn"}>
                    {ACTION[mission.state]}
                  </Link>
                  <p className="font-game text-lg leading-none text-sky">
                    {mission.stopCount} stops, {mission.estimatedMinutes} min,{" "}
                    {mission.state === "COMPLETED"
                      ? `${mission.pointsEarned} points earned`
                      : `up to ${mission.mostPoints} points`}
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
                  <h3 className="text-lg">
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
    <svg viewBox="0 0 64 64" className="size-14 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="badge-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c9" />
          <stop offset="0.45" stopColor="#ffc423" />
          <stop offset="1" stopColor="#ce8e00" />
        </linearGradient>
        <linearGradient id="badge-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0069aa" />
          <stop offset="1" stopColor="#001a3d" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill={earned ? "url(#badge-gold)" : "#0069aa"} />
      <circle cx="32" cy="32" r="24" fill="url(#badge-glass)" />
      {earned ? (
        <path d="M32 15l5 11.300 12.300 1.200-9.300 8.200 2.700 12.100L32 41.500l-10.700 6.300L24 35.700l-9.300-8.200L27 26.300z" fill="url(#badge-gold)" />
      ) : (
        <path
          d="M25 27a7 7 0 1 1 10 6.300c-2.300 1.200-3 2.300-3 4.700M32 44.500v.5"
          fill="none"
          stroke="#79bde9"
          strokeWidth="4.500"
          strokeLinecap="round"
        />
      )}
      <path d="M12 26a22 22 0 0 1 40 0a30 18 0 0 0-40 0z" fill="#fff" opacity="0.22" />
    </svg>
  );
}

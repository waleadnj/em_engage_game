import { notFound } from "next/navigation";
import { NarrowPage } from "@/components/narrow-page";
import { FlightsToggle } from "@/components/flight/flights-toggle";
import { StartMissionButton } from "@/components/start-mission-button";
import { listMissions } from "@/server/services/missions";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Trail" };

export default async function MissionPage({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await requirePlayer();
  const { slug } = await params;
  const mission = (await listMissions(actor)).find((candidate) => candidate.slug === slug);
  if (!mission) notFound();
  const { flightsEnabled } = await getSettings();
  const done = mission.state === "COMPLETED";
  return (
    <NarrowPage title={mission.title}>
      <p className="text-lg">{mission.description}</p>
      <ul className="panel grid gap-3 p-6">
        <li>
          {mission.stopCount} stops with a question at each, about {mission.estimatedMinutes} minutes, no timer.
        </li>
        {mission.hasMaterial && <li>Some stops start with something short to read or watch.</li>}
        <li>Each answer is final once you lock it in, and you&apos;ll see why it&apos;s right or wrong.</li>
        <li>
          {mission.finishPoints} points for finishing
          {mission.answerPoints > 0 && `, plus ${mission.answerPoints} for each correct answer`}. That&apos;s up to{" "}
          {mission.mostPoints}.
        </li>
        {done && (
          <li>
            You&apos;ve earned {mission.pointsEarned} points here so far.
            {mission.answerPoints > 0 && " Play again to beat your best score and earn the difference."}
          </li>
        )}
      </ul>
      {flightsEnabled && <FlightsToggle />}
      <StartMissionButton
        slug={slug}
        label={done ? "Play again" : mission.state === "IN_PROGRESS" ? "Carry on" : "Start the trail"}
      />
    </NarrowPage>
  );
}

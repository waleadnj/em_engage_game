import { notFound } from "next/navigation";
import { cache } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { FlightsToggle } from "@/components/flight/flights-toggle";
import { StartMissionButton } from "@/components/start-mission-button";
import { listMissions } from "@/server/services/missions";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

type Props = { params: Promise<{ slug: string }> };

const findMission = cache(async (slug: string) => {
  const actor = await requirePlayer();
  return (await listMissions(actor)).find((candidate) => candidate.slug === slug);
});

export async function generateMetadata({ params }: Props) {
  return { title: (await findMission((await params).slug))?.title ?? "Trail" };
}

export default async function MissionPage({ params }: Props) {
  const { slug } = await params;
  const mission = await findMission(slug);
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
        {done && (
          <li>
            You&apos;ve earned {mission.pointsEarned} points here so far.
            {mission.answerPoints > 0 && " Play again to beat your best score and earn the difference."}
          </li>
        )}
      </ul>
      {flightsEnabled && <FlightsToggle />}
      <table className="panel w-full border-separate border-spacing-0 p-5 text-left">
        <caption className="sr-only">Points you can earn on this trail</caption>
        <thead className="font-game text-base text-sky">
          <tr>
            <th scope="col" className="pb-2">
              Earned for
            </th>
            <th scope="col" className="pb-2 pl-4 text-right">
              Points
            </th>
            <th scope="col" className="pb-2 pl-4 text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="py-1 font-normal">
              Finishing the trail
            </th>
            <td className="pl-4 text-right">{mission.finishPoints}</td>
            <td className="pl-4 text-right">{mission.finishPoints}</td>
          </tr>
          {mission.answerPoints > 0 && (
            <tr>
              <th scope="row" className="py-1 font-normal">
                Each correct answer
              </th>
              <td className="pl-4 text-right">{mission.answerPoints}</td>
              <td className="pl-4 text-right">{mission.answerPoints * mission.stopCount}</td>
            </tr>
          )}
        </tbody>
        <tfoot className="font-semibold text-sun">
          <tr>
            <th scope="row" className="pt-2" colSpan={2}>
              Most you can earn
            </th>
            <td className="pt-2 pl-4 text-right">{mission.mostPoints}</td>
          </tr>
        </tfoot>
      </table>
      <StartMissionButton
        slug={slug}
        label={done ? "Play again" : mission.state === "IN_PROGRESS" ? "Carry on" : "Start the trail"}
      />
    </NarrowPage>
  );
}

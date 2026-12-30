import Link from "next/link";
import { redirect } from "next/navigation";
import { NarrowPage } from "@/components/narrow-page";
import { getLeaderboard } from "@/server/services/leaderboard";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Leaderboard" };

export default async function LeaderboardPage() {
  const actor = await requirePlayer();
  if (actor.role !== "STUDENT") redirect("/dashboard");
  const { leaders, optedIn } = await getLeaderboard(actor);
  return (
    <NarrowPage title="This week's top flyers">
      <p>Points earned since Monday, from students who chose to appear. It starts over every week, and it&apos;s only for fun.</p>
      {leaders.length === 0 ? (
        <p className="panel p-5">Nobody&apos;s on the board yet this week.</p>
      ) : (
        <div className="panel p-5">
          <table className="w-full font-game text-2xl leading-none">
            <thead className="text-left text-sky">
              <tr>
                <th scope="col" className="w-16 pb-3 font-normal">
                  Place
                </th>
                <th scope="col" className="pb-3 font-normal">
                  Name
                </th>
                <th scope="col" className="pb-3 text-right font-normal">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((leader, index) => (
                <tr key={index} className={leader.isYou ? "text-sun" : ""}>
                  <td className="py-2">{leader.place}</td>
                  <td className="py-2 break-words">
                    {leader.name}
                    {leader.isYou && " (you)"}
                  </td>
                  <td className="py-2 text-right">{leader.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        {optedIn ? "You're taking part. " : "You're not on the leaderboard, and nobody can see your points. "}
        <Link href="/settings" className="link">
          {optedIn ? "Leave the leaderboard in Settings" : "Join in Settings"}
        </Link>
      </p>
    </NarrowPage>
  );
}

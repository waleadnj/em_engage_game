import Link from "next/link";
import { NarrowPage } from "@/components/narrow-page";
import { formatDate } from "@/lib/week";
import { getHistory } from "@/server/services/profile";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "History" };

export default async function HistoryPage() {
  const history = await getHistory(await requirePlayer());
  return (
    <NarrowPage title="Your history">
      {history.length === 0 ? (
        <>
          <p>You haven&apos;t finished a trail yet. Your results will show up here.</p>
          <Link href="/dashboard" className="btn justify-self-start">
            Choose a trail
          </Link>
        </>
      ) : (
        <ul className="grid gap-7">
          {history.map((entry) => (
            <li key={entry.id} className="panel p-5">
              <h2 className="text-sun">{entry.title}</h2>
              <p className="mt-2">
                Finished {formatDate(entry.completedAt)} for {entry.points} points
              </p>
              <p className="text-muted">
                Best score {entry.best.score} of {entry.best.total}, played {entry.runs === 1 ? "once" : `${entry.runs} times`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </NarrowPage>
  );
}

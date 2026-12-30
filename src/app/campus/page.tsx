import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { NarrowPage } from "@/components/narrow-page";
import { listCampusProgress } from "@/server/services/campus";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Campus" };

export default async function CampusPage() {
  const actor = await requirePlayer();
  if (!(await getSettings()).campusEnabled) notFound();
  const campuses = await listCampusProgress(actor);
  if (campuses.length === 1) redirect(`/campus/${campuses[0]!.map.id}`);
  return (
    <NarrowPage title="Choose a campus">
      <ul className="grid gap-4">
        {campuses.map(({ map, places, found }) => (
          <li key={map.id} className="panel p-5">
            <h2>{map.name}</h2>
            <p className="mt-1">
              {found.length} of {places.length} places found
            </p>
            <Link href={`/campus/${map.id}`} className="btn mt-4">
              Explore {map.name}
            </Link>
          </li>
        ))}
      </ul>
    </NarrowPage>
  );
}

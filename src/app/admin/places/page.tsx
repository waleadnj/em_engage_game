import Link from "next/link";
import { addPlaceForm, setPlaceVisibleForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { can } from "@/server/permissions";
import { listPlaces } from "@/server/services/places";
import { requireActor } from "@/server/session";

export const metadata = { title: "Places" };

const DONE: Record<string, string> = {
  published: "Published. Players see it the next time they open the map.",
  submitted: "Sent for review.",
  returned: "Sent back to the writer.",
  discarded: "Unpublished changes discarded.",
};
const VISIBILITY = { NEW: "Never published", LIVE: "Live", HIDDEN: "Hidden" };

export default async function PlacesPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const actor = await requireActor();
  const [campuses, { done }] = await Promise.all([listPlaces(actor), searchParams]);
  const canPublish = can(actor, "content:publish");
  return (
    <>
      <h1>Places on the campus map</h1>
      <p role="status" className="mt-2 font-semibold text-good">
        {(done && DONE[done]) || ""}
      </p>
      {campuses.map(({ map, places }) => (
        <section key={map.id} className="mt-6" aria-labelledby={map.id}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id={map.id}>{map.name}</h2>
            <ActionForm action={addPlaceForm} values={{ mapId: map.id }}>
              <button className="btn">New place</button>
            </ActionForm>
          </div>
          {places.length === 0 && <p className="mt-4">No places yet. Add the first one.</p>}
          <ul className="mt-4 grid gap-3">
            {places.map((place) => (
              <li key={place.id} className="panel flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-60 flex-1">
                  <h3 className="text-lg">
                    <Link href={`/admin/places/${place.id}`} className="link">
                      {place.name}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm font-semibold">
                    {VISIBILITY[place.visibility]}
                    {place.draftStatus === "IN_REVIEW" && ", changes waiting for review"}
                    {place.draftStatus === "DRAFT" && place.visibility !== "NEW" && ", with unpublished changes"}
                    {place.editedBy && ` (last edited by ${place.editedBy})`}
                  </p>
                </div>
                {canPublish && place.visibility !== "NEW" && (
                  <ActionForm action={setPlaceVisibleForm} values={{ id: place.id, visible: place.visibility === "LIVE" ? "no" : "yes" }}>
                    <button className="btn-small" aria-label={`${place.visibility === "LIVE" ? "Hide" : "Show"} ${place.name}`}>
                      {place.visibility === "LIVE" ? "Hide" : "Show"}
                    </button>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

import Link from "next/link";
import { addTrail, moveTrailForm, setVisibleForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { MoveButtons } from "@/components/admin/move-buttons";
import { can } from "@/server/permissions";
import { listStages } from "@/server/services/stages";
import { listTrails } from "@/server/services/trails";
import { requireActor } from "@/server/session";

export const metadata = { title: "Trails" };

const DONE: Record<string, string> = {
  published: "Published. Players see the new version from their next game.",
  submitted: "Sent for review.",
  returned: "Sent back to the writer.",
  discarded: "Unpublished changes discarded.",
};
const VISIBILITY = { DRAFT: "Never published", PUBLISHED: "Live", ARCHIVED: "Hidden" };

export default async function TrailsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const actor = await requireActor();
  const [trails, stages, { done }] = await Promise.all([listTrails(actor), listStages(actor), searchParams]);
  const canPublish = can(actor, "content:publish");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Trails</h1>
        <ActionForm action={addTrail}>
          <button className="btn">New trail</button>
        </ActionForm>
      </div>
      <p role="status" className="mt-2 font-semibold text-good">
        {(done && DONE[done]) || ""}
      </p>
      <p className="mt-1 text-muted">Players see live trails in this order, if the trail is meant for them and their stage. Ones they&apos;ve finished move to the end.</p>
      {trails.length === 0 && <p className="mt-6">No trails yet. Create the first one.</p>}
      <ul className="mt-6 grid gap-3">
        {trails.map((trail, index) => {
          const names = stages.filter((stage) => trail.stageIds.includes(stage.id)).map((stage) => stage.name);
          return (
            <li key={trail.id} className="panel flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-60 flex-1">
                <h2>
                  <Link href={`/admin/trails/${trail.id}`} className="link">
                    {trail.title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {trail.audience === "PARENT" ? "Parents and guardians" : `Students: ${names.join(", ") || "no stage chosen"}`}
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {VISIBILITY[trail.visibility]}
                  {trail.openStatus === "IN_REVIEW" && ", changes waiting for review"}
                  {trail.openStatus === "DRAFT" && trail.visibility !== "DRAFT" && ", with unpublished changes"}
                  {trail.openStatus && trail.editedBy && ` (last edited by ${trail.editedBy})`}
                </p>
              </div>
              {canPublish && (
                <div className="flex flex-wrap gap-2">
                  {trail.visibility !== "DRAFT" && (
                    <ActionForm
                      action={setVisibleForm}
                      values={{ id: trail.id, visible: trail.visibility === "PUBLISHED" ? "no" : "yes" }}
                    >
                      <button className="btn-small" aria-label={`${trail.visibility === "PUBLISHED" ? "Hide" : "Show"} ${trail.title}`}>
                        {trail.visibility === "PUBLISHED" ? "Hide" : "Show"}
                      </button>
                    </ActionForm>
                  )}
                  <MoveButtons
                    id={trail.id}
                    name={trail.title}
                    first={index === 0}
                    last={index === trails.length - 1}
                    action={moveTrailForm}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

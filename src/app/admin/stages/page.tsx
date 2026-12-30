import { deleteStageForm, moveStageForm, saveStageForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { MoveButtons } from "@/components/admin/move-buttons";
import { can } from "@/server/permissions";
import { listStages, type StageSummary } from "@/server/services/stages";
import { requireActor } from "@/server/session";

export const metadata = { title: "Stages" };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default async function StagesPage() {
  const actor = await requireActor();
  const stages = await listStages(actor);
  const canEdit = can(actor, "content:publish");
  return (
    <>
      <h1>Enrollment stages</h1>
      <p className="mt-2 max-w-prose text-muted">
        A student&apos;s stage decides which trails they see. New students start in the first stage. An administrator can move a
        student on the People page.
      </p>
      <ol className="mt-6 grid gap-4">
        {stages.map((stage, index) => (
          <li key={stage.id} className="panel grid gap-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2>
                  {index + 1}. {stage.name}
                </h2>
                <p className="text-sm text-muted">
                  {plural(stage.studentCount, "student")}, {plural(stage.trailCount, "trail")}
                </p>
              </div>
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <MoveButtons id={stage.id} name={stage.name} first={index === 0} last={index === stages.length - 1} action={moveStageForm} />
                  {stage.studentCount === 0 && stage.trailCount === 0 && stages.length > 1 && (
                    <ActionForm action={deleteStageForm} values={{ id: stage.id }} confirm={`Delete the ${stage.name} stage?`}>
                      <button className="btn-small" aria-label={`Delete ${stage.name}`}>
                        Delete
                      </button>
                    </ActionForm>
                  )}
                </div>
              )}
            </div>
            {canEdit ? <StageForm stage={stage} /> : <p>{stage.description}</p>}
          </li>
        ))}
      </ol>
      {canEdit && (
        <section className="panel mt-8 p-5 sm:p-6">
          <h2>Add a stage</h2>
          {/* A new key clears the form once the stage has been added. */}
          <StageForm key={stages.length} />
        </section>
      )}
    </>
  );
}

function StageForm({ stage }: { stage?: StageSummary }) {
  const prefix = stage?.id ?? "new";
  return (
    <ActionForm action={saveStageForm} values={stage ? { id: stage.id } : {}} announce className="mt-1 grid items-end gap-4 sm:grid-cols-[1fr_2fr_auto]">
      <div>
        <label htmlFor={`${prefix}-name`} className="font-semibold">
          Name
        </label>
        <input id={`${prefix}-name`} key={stage?.name} name="name" className="input mt-1.5" required maxLength={30} defaultValue={stage?.name} />
      </div>
      <div>
        <label htmlFor={`${prefix}-description`} className="font-semibold">
          Description
        </label>
        <input
          id={`${prefix}-description`}
          key={stage?.description}
          name="description"
          className="input mt-1.5"
          required
          maxLength={160}
          defaultValue={stage?.description}
        />
      </div>
      <button className="btn-quiet">{stage ? "Save" : "Add stage"}</button>
    </ActionForm>
  );
}

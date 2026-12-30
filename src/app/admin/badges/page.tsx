import { redirect } from "next/navigation";
import { deleteBadgeForm, deleteLevelForm, retireBadgeForm, saveLevelForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { BadgeForm } from "@/components/admin/badge-form";
import { campusMaps } from "@/content/campus-maps";
import { can, homePath } from "@/server/permissions";
import { listBadges, listLevels, listTrailChoices } from "@/server/services/rewards";
import { requireActor } from "@/server/session";

export const metadata = { title: "Badges and levels" };

const players = (count: number) => (count === 1 ? "1 player" : `${count.toLocaleString("en-US")} players`);

export default async function BadgesPage() {
  const actor = await requireActor();
  if (!can(actor, "content:publish")) redirect(homePath(actor));
  const [badges, trails, { levels, available, trailCount }] = await Promise.all([
    listBadges(actor),
    listTrailChoices(actor),
    listLevels(actor),
  ]);
  const maps = campusMaps.map(({ id, name }) => ({ id, title: name }));
  const top = levels.at(-1);
  return (
    <>
      <h1>Badges and levels</h1>

      <h2 className="mt-8" id="levels">
        Levels
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        Players move up as they earn points. Changing a number never moves anyone down a level they&apos;ve reached.
      </p>
      <p className="mt-3 max-w-prose font-semibold">
        {trailCount === 1 ? "The student trail that's live now is" : `The ${trailCount} student trails live now are`} worth up to{" "}
        {available.toLocaleString("en-US")} points.
        {top && top.minimumPoints > available && ` ${top.name} needs ${top.minimumPoints.toLocaleString("en-US")}, so nobody can reach it yet.`}
      </p>
      <ol className="panel mt-4 divide-y divide-line">
        {levels.map((level, index) => (
          <li key={level.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_15rem] sm:px-5">
            <LevelForm level={level} number={index + 1} isFirst={index === 0} />
            <div className="flex min-h-12 items-center justify-between gap-4 text-sm text-muted sm:mt-7.5">
              <span>{index === 0 ? "Everyone starts here" : `Reached by ${players(level.reachedBy)}`}</span>
              {index > 0 && level.reachedBy === 0 && (
                <ActionForm action={deleteLevelForm} values={{ id: level.id }} confirm={`Delete the ${level.name} level?`}>
                  <button className="btn-small" aria-label={`Delete ${level.name}`}>
                    Delete
                  </button>
                </ActionForm>
              )}
            </div>
          </li>
        ))}
      </ol>
      <section className="panel mt-4 p-5" aria-labelledby="add-level">
        <h3 id="add-level" className="text-lg">
          Add a level
        </h3>
        {/* A new key clears the form once the level has been added. */}
        <LevelForm key={levels.length} />
      </section>

      <h2 className="mt-12" id="badges">
        Badges
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        Saving a badge also gives it to everyone who has already earned it. Nobody loses a badge they have, even if you change the
        rule or retire it.
      </p>
      <section className="panel mt-4 p-5" aria-labelledby="add-badge">
        <h3 id="add-badge" className="mb-3 text-lg">
          Add a badge
        </h3>
        <BadgeForm key={badges.length} trails={trails} maps={maps} />
      </section>
      <ul className="mt-4 grid gap-4">
        {badges.map((badge) => (
          <li key={badge.id} className="panel p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg">
                {badge.name}
                {badge.retired && " (retired)"}
              </h3>
              <div className="flex items-center gap-3 text-sm text-muted">
                <span>Earned by {players(badge.earnedBy)}</span>
                <ActionForm action={retireBadgeForm} values={{ id: badge.id, retired: badge.retired ? "no" : "yes" }}>
                  <button className="btn-small" aria-label={`${badge.retired ? "Bring back" : "Retire"} ${badge.name}`}>
                    {badge.retired ? "Bring back" : "Retire"}
                  </button>
                </ActionForm>
                {badge.earnedBy === 0 && (
                  <ActionForm action={deleteBadgeForm} values={{ id: badge.id }} confirm={`Delete the ${badge.name} badge?`}>
                    <button className="btn-small" aria-label={`Delete ${badge.name}`}>
                      Delete
                    </button>
                  </ActionForm>
                )}
              </div>
            </div>
            <BadgeForm badge={badge} trails={trails} maps={maps} />
          </li>
        ))}
      </ul>
    </>
  );
}

function LevelForm({ level, number, isFirst }: { level?: { id: string; name: string; minimumPoints: number }; number?: number; isFirst?: boolean }) {
  const prefix = level?.id ?? "new-level";
  return (
    <ActionForm
      action={saveLevelForm}
      values={{ ...(level && { id: level.id }), ...(isFirst && { minimumPoints: "0" }) }}
      announce
      className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_auto]"
    >
      <div>
        <label htmlFor={`${prefix}-name`} className="font-semibold">
          {number ? `Level ${number}` : "Name"}
        </label>
        <input id={`${prefix}-name`} key={level?.name} name="name" className="input mt-1.5" required maxLength={30} defaultValue={level?.name} />
      </div>
      <div>
        <label htmlFor={`${prefix}-points`} className="font-semibold">
          Points needed
        </label>
        <input
          id={`${prefix}-points`}
          key={level?.minimumPoints}
          name={isFirst ? undefined : "minimumPoints"}
          inputMode="numeric"
          className="input mt-1.5"
          required
          disabled={isFirst}
          defaultValue={level?.minimumPoints}
        />
      </div>
      <button className="btn-quiet">{level ? "Save" : "Add level"}</button>
    </ActionForm>
  );
}

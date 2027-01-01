import { redirect } from "next/navigation";
import { changeRoleForm, changeStageForm, removePersonForm, resetNameForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ResetLinkForm } from "@/components/admin/reset-link-form";
import { emailIsOn } from "@/lib/config";
import { ROLE_LABELS } from "@/lib/roles";
import { can, homePath } from "@/server/permissions";
import { findPerson, listLeadersForReview, listStaff } from "@/server/services/people";
import { listStages } from "@/server/services/stages";
import { requireActor } from "@/server/session";

export const metadata = { title: "People" };

// Counselor is left out until that role has something to do.
const ASSIGNABLE = ["STUDENT", "PARENT", "CONTENT_AUTHOR", "CONTENT_ADMIN", "SYSTEM_ADMIN"] as const;

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ email?: string | string[]; done?: string }> }) {
  const actor = await requireActor();
  if (!can(actor, "people:manage")) redirect(homePath(actor));
  const { email: raw, done } = await searchParams;
  const email = typeof raw === "string" ? raw.slice(0, 254) : "";
  const [staff, person, stages, leaders] = await Promise.all([
    listStaff(actor),
    email ? findPerson(actor, email) : null,
    listStages(actor),
    listLeadersForReview(actor),
  ]);
  return (
    <>
      <h1>People</h1>
      <p role="status" className="mt-2 font-semibold text-good">
        {done === "removed" ? "Their personal information was removed." : ""}
      </p>
      <ul className="mt-3 grid max-w-prose gap-1 text-muted">
        <li>
          <strong className="text-ink">Writers</strong> create and edit trails, then send them for review.
        </li>
        <li>
          <strong className="text-ink">Publishers</strong> also approve and publish trails, and edit stages.
        </li>
        <li>
          <strong className="text-ink">Administrators</strong> also manage people.
        </li>
      </ul>

      <section className="panel mt-8 p-5 sm:p-6">
        <h2>Find someone</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-60 flex-1">
            <label htmlFor="email" className="font-semibold">
              Email
            </label>
            <p id="email-hint" className="text-sm text-muted">
              {emailIsOn()
                ? "They need to create an account and confirm their email first."
                : "They need to create an account first. This site doesn't check emails, so make sure an account is really theirs before giving it a staff role."}
            </p>
            <input id="email" name="email" type="email" required className="input mt-1.5" defaultValue={email} aria-describedby="email-hint" />
          </div>
          <button className="btn">Find</button>
        </form>
        {email && !person && <p className="mt-4">{emailIsOn() ? "No confirmed account uses that email." : "No account uses that email."}</p>}
        {person && (
          <div key={person.id} className="mt-6 grid gap-5 border-t border-line pt-5">
            <p>
              <strong>{person.name}</strong>, {person.email}
            </p>
            {person.id === actor.id ? (
              <p>This is you. Another administrator can change your role.</p>
            ) : (
              <ActionForm action={changeRoleForm} values={{ userId: person.id }} announce className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="role" className="font-semibold">
                    Role
                  </label>
                  <select id="role" key={person.role} name="role" className="input mt-1.5" defaultValue={person.role}>
                    {ASSIGNABLE.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <button className="btn-quiet">Save role</button>
              </ActionForm>
            )}
            {person.role === "STUDENT" && person.studentProfile && (
              <ActionForm action={changeStageForm} values={{ userId: person.id }} announce className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="stageId" className="font-semibold">
                    Enrollment stage
                  </label>
                  <select
                    id="stageId"
                    key={person.studentProfile.stageId}
                    name="stageId"
                    className="input mt-1.5"
                    defaultValue={person.studentProfile.stageId}
                  >
                    {stages.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button className="btn-quiet">Save stage</button>
              </ActionForm>
            )}
            {!emailIsOn() && person.id !== actor.id && <ResetLinkForm userId={person.id} />}
            {(person.role === "STUDENT" || person.role === "PARENT") && (
              <details>
                <summary className="link w-fit cursor-pointer">Remove this person&apos;s information</summary>
                <div className="mt-3 rounded-md border border-bad p-4">
                  <p>
                    Use this when someone asks for their information to be removed, and only after checking that the request is
                    really from them. It deletes their email, name, password, profile and answers, and signs them out. Their
                    points stay in your totals with no name attached. <strong>It can&apos;t be undone.</strong>
                  </p>
                  <ActionForm action={removePersonForm} values={{ userId: person.id }} className="mt-4 grid justify-items-start gap-3">
                    <div className="w-full max-w-md">
                      <label htmlFor="confirmEmail" className="font-semibold">
                        Type their email to confirm
                      </label>
                      <input id="confirmEmail" name="confirmEmail" type="email" required autoComplete="off" className="input mt-1.5" />
                    </div>
                    <button className="btn-quiet text-bad">Remove information</button>
                  </ActionForm>
                </div>
              </details>
            )}
          </div>
        )}
      </section>

      <h2 className="mt-10">Names on this week&apos;s leaderboard</h2>
      <p className="mt-1 text-muted">Resetting a name replaces it with a number and takes the student off the leaderboard.</p>
      {leaders.length === 0 ? (
        <p className="mt-3">Nobody yet this week.</p>
      ) : (
        <ul className="panel mt-3 divide-y divide-line">
          {leaders.map((leader) => (
            <li key={leader.userId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <strong>{leader.name}</strong>
              <ActionForm action={resetNameForm} values={{ userId: leader.userId }} confirm={`Reset the name "${leader.name}"?`}>
                <button className="btn-small" aria-label={`Reset name: ${leader.name}`}>
                  Reset name
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10">Staff</h2>
      <ul className="panel mt-3 divide-y divide-line">
        {staff.map((member) => (
          <li key={member.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-3">
            <span>
              <strong>{member.name}</strong> <span className="text-muted">{member.email}</span>
            </span>
            <span>{ROLE_LABELS[member.role]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

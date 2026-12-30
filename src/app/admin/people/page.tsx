import { redirect } from "next/navigation";
import { changeRoleForm, changeStageForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { ROLE_LABELS } from "@/lib/roles";
import { can, homePath } from "@/server/permissions";
import { findPerson, listStaff } from "@/server/services/people";
import { listStages } from "@/server/services/stages";
import { requireActor } from "@/server/session";

export const metadata = { title: "People" };

// Counselor is left out until that role has something to do.
const ASSIGNABLE = ["STUDENT", "PARENT", "CONTENT_AUTHOR", "CONTENT_ADMIN", "SYSTEM_ADMIN"] as const;

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  const actor = await requireActor();
  if (!can(actor, "people:manage")) redirect(homePath(actor));
  const { email: raw } = await searchParams;
  const email = typeof raw === "string" ? raw.slice(0, 254) : "";
  const [staff, person, stages] = await Promise.all([
    listStaff(actor),
    email ? findPerson(actor, email) : null,
    listStages(actor),
  ]);
  return (
    <>
      <h1>People</h1>
      <ul className="mt-3 grid max-w-prose gap-1 text-moss">
        <li>
          <strong className="text-pine">Writers</strong> create and edit trails, then send them for review.
        </li>
        <li>
          <strong className="text-pine">Publishers</strong> also approve and publish trails, and edit stages.
        </li>
        <li>
          <strong className="text-pine">Administrators</strong> also manage people.
        </li>
      </ul>

      <section className="panel mt-8 p-5 sm:p-6">
        <h2>Find someone</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3">
          <div className="min-w-60 flex-1">
            <label htmlFor="email" className="font-semibold">
              Email
            </label>
            <p id="email-hint" className="text-sm text-moss">
              They need to create an account and confirm their email first.
            </p>
            <input id="email" name="email" type="email" required className="input mt-1.5" defaultValue={email} aria-describedby="email-hint" />
          </div>
          <button className="btn">Find</button>
        </form>
        {email && !person && <p className="mt-4">No confirmed account uses that email.</p>}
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
          </div>
        )}
      </section>

      <h2 className="mt-10">Staff</h2>
      <ul className="panel mt-3 divide-y divide-line">
        {staff.map((member) => (
          <li key={member.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-3">
            <span>
              <strong>{member.name}</strong> <span className="text-moss">{member.email}</span>
            </span>
            <span>{ROLE_LABELS[member.role]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

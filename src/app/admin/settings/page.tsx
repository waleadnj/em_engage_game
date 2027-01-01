import { redirect } from "next/navigation";
import { setAccessibilityContactForm, setCampusForm, setContactForm, setFlightsForm } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";
import { can, homePath } from "@/server/permissions";
import { getSettings } from "@/server/services/settings";
import { requireActor } from "@/server/session";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const actor = await requireActor();
  if (!can(actor, "content:publish")) redirect(homePath(actor));
  const { flightsEnabled, campusEnabled, contactEmail, accessibilityEmail } = await getSettings();
  return (
    <>
      <h1>Settings</h1>
      <section className="panel mt-6 max-w-2xl p-5 sm:p-6" aria-labelledby="flights">
        <h2 id="flights">Flights between stops</h2>
        <p className="mt-2 leading-relaxed">
          Players steer the osprey to the next stop for about 15 seconds. With flights off, they go straight to the next
          question. Points, badges and progress stay the same either way.
        </p>
        <p className="mt-3 text-lg font-bold">Flights are {flightsEnabled ? "on" : "off"} for everyone.</p>
        <ActionForm action={setFlightsForm} values={{ flights: flightsEnabled ? "off" : "on" }} className="mt-4 grid justify-items-start gap-3">
          <button className={flightsEnabled ? "btn-quiet" : "btn"}>Turn flights {flightsEnabled ? "off" : "on"}</button>
        </ActionForm>
        <p className="mt-4 text-sm text-muted">
          A change applies the next time someone opens or reloads a trail. While flights are on, each player can still skip
          them or turn them off for themselves.
        </p>
      </section>
      <section className="panel mt-6 max-w-2xl p-5 sm:p-6" aria-labelledby="campus">
        <h2 id="campus">Campus map</h2>
        <p className="mt-2 leading-relaxed">
          Players fly over campus, discover buildings and solve clues to find them again. Turning it off hides it from everyone
          and keeps what they&apos;ve found.
        </p>
        <p className="mt-3 text-lg font-bold">The campus map is {campusEnabled ? "on" : "off"} for everyone.</p>
        <ActionForm action={setCampusForm} values={{ campus: campusEnabled ? "off" : "on" }} className="mt-4 grid justify-items-start gap-3">
          <button className={campusEnabled ? "btn-quiet" : "btn"}>Turn the campus map {campusEnabled ? "off" : "on"}</button>
        </ActionForm>
      </section>
      <section className="panel mt-6 max-w-2xl p-5 sm:p-6" aria-labelledby="contact">
        <h2 id="contact">Privacy contact</h2>
        <p className="mt-2 leading-relaxed">
          Shown on the privacy page for questions about personal information. Use a shared office address that someone checks.
        </p>
        <ActionForm action={setContactForm} announce className="mt-4 grid justify-items-start gap-3">
          <div className="w-full">
            <label htmlFor="contactEmail" className="font-semibold">
              Privacy contact email
            </label>
            <input
              id="contactEmail"
              key={contactEmail}
              name="contactEmail"
              type="email"
              maxLength={254}
              className="input mt-1.5"
              defaultValue={contactEmail ?? ""}
            />
          </div>
          <button className="btn-quiet">Save contact</button>
        </ActionForm>
        {!contactEmail && <p className="mt-3 text-sm font-semibold">Not set yet. Add one before real students take part.</p>}
      </section>
      <section className="panel mt-6 max-w-2xl p-5 sm:p-6" aria-labelledby="accessibility">
        <h2 id="accessibility">Accessibility contact</h2>
        <p className="mt-2 leading-relaxed">
          Shown on the accessibility page, for people who need help or find something they can&apos;t use. Until you set one, that
          page shows the privacy contact.
        </p>
        <ActionForm action={setAccessibilityContactForm} announce className="mt-4 grid justify-items-start gap-3">
          <div className="w-full">
            <label htmlFor="accessibilityEmail" className="font-semibold">
              Accessibility contact email
            </label>
            <input
              id="accessibilityEmail"
              key={accessibilityEmail}
              name="accessibilityEmail"
              type="email"
              maxLength={254}
              className="input mt-1.5"
              defaultValue={accessibilityEmail ?? ""}
            />
          </div>
          <button className="btn-quiet">Save accessibility contact</button>
        </ActionForm>
      </section>
    </>
  );
}

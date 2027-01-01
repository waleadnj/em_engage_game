import { NarrowPage } from "@/components/narrow-page";
import { getSettings } from "@/server/services/settings";

export const metadata = { title: "Accessibility" };

export default async function AccessibilityPage() {
  const { accessibilityEmail, contactEmail, flightsEnabled, campusEnabled } = await getSettings();
  const email = accessibilityEmail ?? contactEmail;
  return (
    <NarrowPage title="Accessibility">
      <p className="bg-tint px-4 py-3">
        Sample text for testing. The institution must review and replace it before real students take part.
      </p>
      <p>
        We want everyone to be able to play. We build and test Osprey Quest against the Web Content Accessibility Guidelines
        (WCAG) 2.1, Level AA. That work is still going on, so you may find something that doesn&apos;t work for you.
      </p>
      <h2>Ways to play</h2>
      <ul className="grid list-disc gap-2 pl-6">
        <li>You can do everything with a keyboard, and there&apos;s no time limit on any question.</li>
        <li>
          Choose Pause motion on any moving picture. If your device is set to reduce motion, the pictures stay still from the
          start.
        </li>
        {flightsEnabled && <li>Flights between stops are optional and never affect points. Skip one, or turn them all off in Settings.</li>}
        {campusEnabled && (
          <li>You don&apos;t have to steer on the campus map. Buttons take you to each place, and you can answer clues from a list.</li>
        )}
        <li>Sound is off until you turn it on, and nothing depends on it.</li>
        <li>Every video comes with captions and a transcript.</li>
      </ul>
      <h2>Need help, or found a problem?</h2>
      <p>
        {email ? (
          <>
            Write to{" "}
            <a href={`mailto:${email}`} className="link break-words">
              {email}
            </a>
            . Tell us the page, what happened, and what you use, such as a screen reader. You can also ask for anything here in
            another format.
          </>
        ) : (
          "A contact address will be added here before launch."
        )}
      </p>
    </NarrowPage>
  );
}

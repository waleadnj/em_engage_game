import { NarrowPage } from "@/components/narrow-page";
import { getSettings } from "@/server/services/settings";

export const metadata = { title: "Privacy" };

export default async function PrivacyPage() {
  const { contactEmail } = await getSettings();
  return (
    <NarrowPage title="Privacy notice">
      <p className="bg-tint px-4 py-3">
        Sample text for testing. The institution must replace it with an approved notice before real students take part.
      </p>
      <h2>What we save</h2>
      <p>
        Your email, display name and password (scrambled so nobody can read it). If you choose to share them, your
        interests and graduation year. Your answers, points, badges and when you used the site. While you&apos;re signed
        in, we also keep your browser type and may keep your IP address.
      </p>
      <h2>Who can see it</h2>
      <p>
        Other players can&apos;t see your activity unless you join the weekly leaderboard. It shows your display name and the
        points you earned that week, nothing else, and you can leave at any time in Settings. Parents can&apos;t see your
        activity.
      </p>
      <p>
        Staff reports show totals. Administrators can also look up an account by its exact email to change its role or stage,
        to help with a forgotten password, or to handle a request about your information.
      </p>
      <h2>What we don&apos;t do</h2>
      <p>
        We don&apos;t use advertising trackers or sell your information. Taking part never affects admission,
        scholarships or financial aid.
      </p>
      <h2>Questions about your information?</h2>
      <p>
        {contactEmail ? (
          <>
            Contact us at{" "}
            <a href={`mailto:${contactEmail}`} className="link break-words">
              {contactEmail}
            </a>
            .
          </>
        ) : (
          "A contact address will be added here before launch."
        )}
      </p>
    </NarrowPage>
  );
}

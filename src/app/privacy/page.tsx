import { NarrowPage } from "@/components/narrow-page";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <NarrowPage title="Privacy notice">
      <p className="rounded-lg bg-sage px-4 py-3">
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
        Other players and parents can&apos;t see your activity. Staff pages in this version show totals only, not
        individuals.
      </p>
      <h2>What we don&apos;t do</h2>
      <p>
        We don&apos;t use advertising trackers or sell your information. Taking part never affects admission,
        scholarships or financial aid.
      </p>
    </NarrowPage>
  );
}

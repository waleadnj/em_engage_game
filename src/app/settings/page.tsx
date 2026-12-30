import Link from "next/link";
import { ChangePasswordForm } from "@/components/auth-forms";
import { FlightsToggle } from "@/components/flight/flights-toggle";
import { NarrowPage } from "@/components/narrow-page";
import { SettingsForm } from "@/components/settings-form";
import { getProfile } from "@/server/services/profile";
import { getSettings } from "@/server/services/settings";
import { requirePlayer } from "@/server/session";

export const metadata = { title: "Settings" };

export default async function PlayerSettingsPage() {
  const actor = await requirePlayer();
  const [profile, { flightsEnabled }] = await Promise.all([getProfile(actor), getSettings()]);
  const thisYear = new Date().getFullYear();
  return (
    <NarrowPage title="Settings">
      <p className="break-words">Signed in as {profile.email}</p>
      <SettingsForm profile={profile} years={Array.from({ length: 7 }, (_, offset) => thisYear + offset)} />

      {flightsEnabled && (
        <section className="mt-6 grid gap-4" aria-labelledby="flights">
          <h2 id="flights">Flights</h2>
          <FlightsToggle />
          <p className="text-base text-muted">Saved on this device as soon as you change it.</p>
        </section>
      )}

      <section className="mt-6 grid gap-4" aria-labelledby="password">
        <h2 id="password">Password</h2>
        <ChangePasswordForm />
      </section>

      <section className="mt-6 grid gap-3" aria-labelledby="privacy">
        <h2 id="privacy">Privacy</h2>
        <p>
          <Link href="/privacy" className="link">
            See what we save, who can see it, and who to contact
          </Link>
        </p>
      </section>
    </NarrowPage>
  );
}

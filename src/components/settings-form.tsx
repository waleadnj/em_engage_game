"use client";

import { startTransition, useActionState } from "react";
import { saveSettings } from "@/app/actions";
import { FormMessage } from "@/components/form-message";
import { ProfileFields } from "@/components/profile-fields";
import type { Profile } from "@/server/services/profile";

export function SettingsForm({ profile, years }: { profile: Profile; years: number[] }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    // Submitting by hand keeps the choices on screen. React would otherwise reset the form.
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => action(form));
      }}
      className="grid gap-7"
    >
      <div>
        <label htmlFor="name" className="font-semibold">
          Display name
        </label>
        <p id="name-hint" className="text-base text-muted">
          A nickname is best. Please don&apos;t use your full name.
        </p>
        <input id="name" name="name" required maxLength={24} autoComplete="nickname" defaultValue={profile.name} aria-describedby="name-hint" className="input mt-1.5" />
      </div>
      {profile.isStudent && (
        <ProfileFields
          years={years}
          graduationYear={profile.graduationYear}
          interests={profile.interests}
          leaderboardOptIn={profile.leaderboardOptIn}
        />
      )}
      <FormMessage message={state && !state.ok ? state.message : null} />
      <div className="flex items-center gap-4">
        <button className="btn" disabled={pending}>
          Save changes
        </button>
        <p role="status" className="font-game text-2xl leading-none text-good">
          {state?.ok && !pending ? state.message : ""}
        </p>
      </div>
    </form>
  );
}

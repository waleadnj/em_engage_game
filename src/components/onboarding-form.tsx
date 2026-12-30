"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveOnboarding } from "@/app/actions";
import { FormMessage } from "@/components/form-message";
import { ProfileFields } from "@/components/profile-fields";

export function OnboardingForm({ isStudent, years }: { isStudent: boolean; years: number[] }) {
  const [state, action, pending] = useActionState(saveOnboarding, null);
  return (
    <form action={action} className="grid gap-7">
      {isStudent && <ProfileFields years={years} />}
      <div className="grid gap-3">
        <label className="choice">
          <input type="checkbox" name="consent" value="yes" required />
          <span>I&apos;ve read the privacy notice and want to take part.</span>
        </label>
        <p>
          <Link href="/privacy" target="_blank" className="link">
            Read the privacy notice (opens a new tab)
          </Link>
        </p>
      </div>
      <FormMessage message={state?.message} />
      <button className="btn" disabled={pending}>
        Start exploring
      </button>
    </form>
  );
}

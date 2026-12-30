"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveOnboarding } from "@/app/actions";
import { FormMessage } from "@/components/form-message";
import { INTERESTS } from "@/lib/interests";

export function OnboardingForm({ isStudent, years }: { isStudent: boolean; years: number[] }) {
  const [state, action, pending] = useActionState(saveOnboarding, null);
  return (
    <form action={action} className="grid gap-7">
      {isStudent && (
        <>
          <fieldset>
            <legend className="font-semibold">What are you curious about? (optional)</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {Object.entries(INTERESTS).map(([key, label]) => (
                <label key={key} className="choice">
                  <input type="checkbox" name="interests" value={key} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="graduationYear" className="font-semibold">
              When do you finish high school? (optional)
            </label>
            <select id="graduationYear" name="graduationYear" className="input mt-1.5">
              <option value="">Prefer not to say</option>
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </div>
        </>
      )}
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

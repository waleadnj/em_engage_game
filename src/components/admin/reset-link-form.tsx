"use client";

import { useActionState } from "react";
import { createResetLinkForm } from "@/app/admin/actions";
import { FormMessage } from "@/components/form-message";

/** Makes a one-time link that an administrator passes on, for sites that don't send email. */
export function ResetLinkForm({ userId }: { userId: string }) {
  const [state, submit, pending] = useActionState(createResetLinkForm, null);
  return (
    <form action={submit} className="grid justify-items-start gap-3">
      <input type="hidden" name="userId" value={userId} />
      <p id="reset-link-hint" className="max-w-prose">
        <strong>Forgot their password?</strong> Make a link and send it to them yourself, after checking that it&apos;s really them.
        Anyone with the link can use it. It works once, for one hour.
      </p>
      <button className="btn-quiet" disabled={pending} aria-describedby="reset-link-hint">
        Make a reset link
      </button>
      <FormMessage message={state && !state.ok ? state.message : null} />
      <div role="status" className="w-full empty:hidden">
        {state?.ok && (
          <>
            <label htmlFor="reset-link" className="font-semibold">
              Copy this link and send it to them
            </label>
            <input id="reset-link" readOnly className="input mt-1.5" value={state.message} onFocus={(event) => event.target.select()} />
          </>
        )}
      </div>
    </form>
  );
}

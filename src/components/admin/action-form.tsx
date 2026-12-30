"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/admin/actions";
import { FormMessage } from "@/components/form-message";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  /** Sent along with the visible fields. */
  values?: Record<string, string>;
  /** Asks before sending. */
  confirm?: string;
  /** Announces success. Leave out where the change is visible on the page. */
  announce?: boolean;
  className?: string;
  children: ReactNode;
};

export function ActionForm({ action, values = {}, confirm, announce, className, children }: Props) {
  const [state, submit, pending] = useActionState(action, null);
  return (
    <form
      action={submit}
      className={className}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <FormMessage message={state && !state.ok ? state.message : null} />
      {announce && (
        <p role="status" className="font-semibold text-good">
          {state?.ok && !pending ? state.message : ""}
        </p>
      )}
    </form>
  );
}

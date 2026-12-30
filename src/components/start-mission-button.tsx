"use client";

import { useActionState } from "react";
import { startMission } from "@/app/actions";
import { FormMessage } from "@/components/form-message";

export function StartMissionButton({ slug, label, quiet }: { slug: string; label: string; quiet?: boolean }) {
  const [state, action, pending] = useActionState(startMission, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="slug" value={slug} />
      <button className={quiet ? "btn-quiet" : "btn"} disabled={pending}>
        {label}
      </button>
      <FormMessage message={state?.message} />
    </form>
  );
}

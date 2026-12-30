import type { FormState } from "@/app/admin/actions";
import { ActionForm } from "@/components/admin/action-form";

export function MoveButtons({
  id,
  name,
  first,
  last,
  action,
}: {
  id: string;
  name: string;
  first: boolean;
  last: boolean;
  action: (state: FormState, form: FormData) => Promise<FormState>;
}) {
  return (
    <ActionForm action={action} values={{ id }} className="flex gap-2">
      <button name="direction" value="up" className="btn-small" disabled={first} aria-label={`Move ${name} up`}>
        Up
      </button>
      <button name="direction" value="down" className="btn-small" disabled={last} aria-label={`Move ${name} down`}>
        Down
      </button>
    </ActionForm>
  );
}

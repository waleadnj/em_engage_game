import type { ReactNode } from "react";

/** Form pieces shared by the trail and place editors. */

export function Section({ title, controls, children }: { title: string; controls?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel grid grid-cols-1 gap-5 p-5 sm:p-7" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>{title}</h2>
        {controls && <div className="flex gap-2">{controls}</div>}
      </div>
      {children}
    </section>
  );
}

export function Small({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="btn-small" aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export function Text({
  label,
  hint,
  value,
  max,
  rows,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  max: number;
  rows?: number;
  onChange: (value: string) => void;
}) {
  const shared = {
    className: "input mt-1.5 py-2.5",
    value,
    maxLength: max,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <label className="block">
      <span className="font-semibold">{label}</span>
      {hint && <span className="block text-sm text-muted">{hint}</span>}
      {rows ? <textarea rows={rows} {...shared} /> : <input {...shared} />}
      {value.length > max * 0.8 && (
        <span className="block text-right text-sm text-muted">
          {value.length} of {max}
        </span>
      )}
    </label>
  );
}

export function Whole({ label, hint, value, max, onChange }: { label: string; hint: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="font-semibold">{label}</span>
      <span className="block text-sm text-muted">{hint}</span>
      <input
        className="input mt-1.5"
        inputMode="numeric"
        value={value === 0 ? "" : value}
        onChange={(event) => onChange(Math.min(max, Number(event.target.value.replace(/\D/g, "")) || 0))}
      />
    </label>
  );
}

export function Check({
  type,
  name,
  label,
  checked,
  onChange,
}: {
  type: "radio" | "checkbox";
  name?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <input type={type} name={name} className="size-5 accent-royal" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

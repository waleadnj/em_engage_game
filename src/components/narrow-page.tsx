import type { ReactNode } from "react";

export function NarrowPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-10 sm:py-14">
      <h1>{title}</h1>
      <div className="mt-6 grid gap-5 leading-relaxed">{children}</div>
    </div>
  );
}

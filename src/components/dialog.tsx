"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

type Props = { labelledBy: string; onClose: () => void; children: ReactNode };

/** A pop-over on top of the page. It opens when rendered, and the page behind can't be used until it closes. */
export function Dialog({ labelledBy, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // Closing before it leaves the page gives focus back to whatever opened it.
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className="panel animate-window m-auto grid max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden p-0 text-ink backdrop:bg-black/60"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Only a press that also began outside counts: a finger flying the osprey may still be down when this opens.
      onPointerDown={(event) => (pressedOutside.current = event.target === event.currentTarget)}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="overflow-y-auto overscroll-contain p-5 sm:p-7">{children}</div>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-full border-2 border-sky bg-navy text-white hover:bg-royal"
      >
        <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
          <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </button>
    </dialog>
  );
}

"use client";

import { NarrowPage } from "@/components/narrow-page";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <NarrowPage title="Something went wrong">
      <p>It&apos;s a problem on our side. Your progress is saved.</p>
      <button className="btn justify-self-start" onClick={reset}>
        Try again
      </button>
    </NarrowPage>
  );
}

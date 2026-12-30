"use client";

import { useState } from "react";
import type { StopView } from "@/lib/game";
import type { Video } from "@/lib/trail-content";

/** The reading or video that comes before a stop's question. */
export function StopMaterial({ stop }: { stop: Pick<StopView, "name" | "reading" | "video" | "transcript"> }) {
  return (
    <div className="mt-5 grid gap-5">
      {stop.reading.trim() && <Prose text={stop.reading} />}
      {stop.video && <VideoPlayer video={stop.video} title={stop.name} />}
      {stop.video && (
        <details>
          <summary className="link w-fit cursor-pointer">Read the transcript</summary>
          <div className="mt-3">
            <Prose text={stop.transcript} />
          </div>
        </details>
      )}
    </div>
  );
}

/** Plain text only: blank lines separate paragraphs, and lines starting "- " become a list. */
function Prose({ text }: { text: string }) {
  const blocks = text.trim().split(/\n\s*\n/);
  return (
    <div className="grid gap-4 leading-relaxed">
      {blocks.map((block, index) => {
        const lines = block.split("\n").map((line) => line.trim());
        return lines.every((line) => line.startsWith("- ")) ? (
          <ul key={index} className="grid list-disc gap-1.5 pl-5">
            {lines.map((line, i) => (
              <li key={i}>{line.slice(2)}</li>
            ))}
          </ul>
        ) : (
          <p key={index} className="whitespace-pre-line">
            {lines.join("\n")}
          </p>
        );
      })}
    </div>
  );
}

/** Contacts the video site only after someone chooses to play. */
function VideoPlayer({ video, title }: { video: Video; title: string }) {
  const [playing, setPlaying] = useState(false);
  if (playing) {
    return (
      <iframe
        src={video.embedUrl}
        title={`Video: ${title}`}
        className="aspect-video w-full rounded-lg bg-pine"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    );
  }
  return (
    <div className="on-pine grid aspect-video w-full place-content-center justify-items-center gap-3 rounded-lg bg-pine p-5 text-center text-white">
      <button className="btn" onClick={() => setPlaying(true)}>
        Play video
      </button>
      <p className="max-w-xs text-sm text-sage">
        This plays from {video.provider}, which may collect information about your visit.
      </p>
    </div>
  );
}

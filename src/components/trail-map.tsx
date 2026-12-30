export type StopState = "ahead" | "current" | "correct" | "learned";

const STOPS = [
  { x: 60, y: 176, label: "Library" },
  { x: 178, y: 96, label: "Lecture hall" },
  { x: 300, y: 168, label: "The quad" },
  { x: 424, y: 88, label: "Studio" },
  { x: 540, y: 150, label: "Stadium" },
] as const;

const LEGS = [
  "M60 176 C 100 176, 116 96, 178 96",
  "M178 96 C 240 96, 240 168, 300 168",
  "M300 168 C 366 168, 362 88, 424 88",
  "M424 88 C 486 88, 480 150, 540 150",
];

/** A decorative campus landmark, drawn above its stop. */
function Landmark({ index }: { index: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const shapes = [
    <path key="library" {...common} d="M-22 0V-22L0-36L22-22V0ZM-11 0V-17M0 0V-17M11 0V-17" />,
    <path key="hall" {...common} d="M-24 0V-20H-9V-40H9V-20H24V0ZM-3 0V-9H3V0M0-40V-49L10-46L0-43" />,
    <path key="quad" {...common} d="M-14 0V-14M-14-14A11 11 0 1 1-13.9-14M14 0V-20M14-20A10 10 0 1 1 14.1-20" />,
    <path key="studio" {...common} d="M-22 0V-26L-8-36V-26L6-36V-26L20-36V0ZM-12-8H-4M6-8H12" />,
    <path key="stadium" {...common} d="M-28 0C-28-14-20-24 0-24S28-14 28 0ZM-14 0C-14-6-8-10 0-10S14-6 14 0M-20-20V-38M20-20V-38M-26-38H-14M14-38H26" />,
  ];
  return shapes[index];
}

export function TrailMap({ stops }: { stops: StopState[] }) {
  const currentIndex = stops.indexOf("current");
  // The marker stays at the last visited stop, so it walks to the next one instead of jumping.
  const lastReached = stops.findLastIndex((stop) => stop !== "ahead");
  const at = STOPS[Math.max(0, lastReached)]!;
  const correct = stops.filter((stop) => stop === "correct").length;
  const done = stops.filter((stop) => stop === "correct" || stop === "learned").length;

  return (
    <svg
      viewBox="0 0 600 230"
      role="img"
      aria-label={`Trail map. ${done} of ${stops.length} stops visited, ${correct} answered correctly.`}
      className="block w-full"
    >
      <g className="stroke-white/7" fill="none" strokeWidth="2">
        <path d="M-10 60C90 10 170 40 260 24S450 10 610 50" />
        <path d="M-10 92C90 40 180 66 270 50S460 34 610 78" />
        <path d="M-10 214C110 236 190 196 300 214S500 186 610 206" />
        <path d="M-10 128C60 100 90 120 130 140S220 128 260 116S350 128 380 140S490 110 610 112" />
      </g>
      {LEGS.map((d, index) => (
        <path
          key={d}
          d={d}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={index < done ? undefined : "2 13"}
          className={index < done ? "stroke-blaze" : "stroke-white/45"}
        />
      ))}
      {STOPS.map((stop, index) => {
        const state = stops[index] ?? "ahead";
        const visited = state === "correct" || state === "learned";
        return (
          <g key={stop.label} transform={`translate(${stop.x} ${stop.y})`}>
            <g transform="translate(0 -24)" className={visited || state === "current" ? "text-white" : "text-white/45"}>
              <Landmark index={index} />
            </g>
            <circle
              r="13"
              strokeWidth="4"
              className={
                state === "correct"
                  ? "fill-blaze stroke-blaze"
                  : state === "learned"
                    ? "fill-pine stroke-blaze"
                    : "fill-pine stroke-white/60"
              }
            />
            {state === "correct" && (
              <path d="M-5.5 0.5L-1.5 4.5L6-4" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-pine" />
            )}
            {state === "learned" && <circle r="4" className="fill-blaze" />}
            <text y="33" textAnchor="middle" className="fill-white font-body text-[14px] font-medium">
              {stop.label}
            </text>
          </g>
        );
      })}
      <g
        className={`transition-[transform,opacity] duration-700 ease-in-out ${currentIndex === -1 ? "opacity-0" : ""}`}
        style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
      >
        <circle r="13" className="fill-white" />
        <path d="M-3.5 7V-7L6-3L-3.5 1" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="fill-pine stroke-pine" />
      </g>
    </svg>
  );
}

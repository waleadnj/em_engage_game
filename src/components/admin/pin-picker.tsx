"use client";

import type { CampusMap } from "@/content/campus-maps";

type Spot = { x: number; y: number };
const STEP = 5;

/** Sets a place's position by clicking the map, or a little at a time with buttons. */
export function PinPicker({
  map,
  at,
  name,
  others,
  onMove,
}: {
  map: CampusMap;
  at: Spot;
  name: string;
  others: (Spot & { name: string })[];
  onMove: (spot: Spot) => void;
}) {
  const move = (x: number, y: number) =>
    onMove({ x: Math.min(map.width, Math.max(0, Math.round(x))), y: Math.min(map.height, Math.max(0, Math.round(y))) });
  const style = ({ x, y }: Spot) => ({ left: `${(x / map.width) * 100}%`, top: `${(y / map.height) * 100}%` });
  return (
    <div>
      <div className="relative overflow-hidden rounded-md border border-muted">
        {/* The buttons below do the same job for keyboards. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a fixed local picture used as a drawing surface */}
        <img
          src={map.image}
          alt={`Map of the ${map.name} campus`}
          draggable={false}
          className="block w-full cursor-crosshair"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            move(((event.clientX - box.left) / box.width) * map.width, ((event.clientY - box.top) / box.height) * map.height);
          }}
        />
        {others.map((other) => (
          <span
            key={other.name}
            title={other.name}
            style={style(other)}
            className="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-white bg-navy"
          />
        ))}
        <span style={style(at)} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full drop-shadow-md">
          <svg viewBox="0 0 24 32" className="h-9 w-7" aria-hidden="true">
            <path d="M12 31C10 23 1 20 1 12a11 11 0 0 1 22 0c0 8-9 11-11 19z" fill="#ffc423" stroke="#002a5c" strokeWidth="2" />
            <circle cx="12" cy="12" r="4.5" fill="#002a5c" />
          </svg>
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={`Move the pin for ${name}`}>
        {(
          [
            ["Up", 0, -STEP],
            ["Down", 0, STEP],
            ["Left", -STEP, 0],
            ["Right", STEP, 0],
          ] as const
        ).map(([label, dx, dy]) => (
          <button key={label} type="button" className="btn-small" onClick={() => move(at.x + dx, at.y + dy)}>
            {label}
          </button>
        ))}
        <p role="status" className="text-sm text-muted">
          {at.x} across, {at.y} down
        </p>
      </div>
    </div>
  );
}

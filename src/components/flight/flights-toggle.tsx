"use client";

import { useSetting } from "@/components/scene/use-setting";

export function FlightsToggle() {
  const [off, setOff] = useSetting("flights-off");
  return (
    <label className="choice">
      <input type="checkbox" checked={!off} onChange={(event) => setOff(!event.target.checked)} />
      Fly the osprey between stops (about 15 seconds each)
    </label>
  );
}

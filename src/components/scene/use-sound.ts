"use client";

import { play } from "./sound";
import { settingIsOn, useSetting } from "./use-setting";

export function useSound() {
  const [on, set] = useSetting("sound");
  return {
    on,
    toggle() {
      set(!on);
      if (!on) play("select");
    },
    play(name: Parameters<typeof play>[0]) {
      if (settingIsOn("sound")) play(name);
    },
  };
}

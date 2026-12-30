"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function settingIsOn(key: string) {
  try {
    return localStorage.getItem(key) === "on";
  } catch {
    return false;
  }
}

/** A switch that starts off and is remembered in this browser only. */
export function useSetting(key: "sound" | "motion-paused" | "flights-off") {
  const on = useSyncExternalStore(subscribe, () => settingIsOn(key), () => false);
  function set(value: boolean) {
    try {
      localStorage.setItem(key, value ? "on" : "off");
    } catch {
      return;
    }
    listeners.forEach((listener) => listener());
  }
  return [on, set] as const;
}

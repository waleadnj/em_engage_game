"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False until the page's scripts are running. Sending a form before then would lose what was entered. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);

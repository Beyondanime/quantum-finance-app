"use client";

import { useState } from "react";
import { computeAll, type QfaComputed } from "./data";

export interface QfaState {
  data: QfaComputed | null;
  error: string | null;
}

/** Loads the market data and runs the full classical + QAOA compute.
 *  Nothing is hardcoded — every number comes from data.json through
 *  lib/qfa.ts.
 *
 *  The compute runs SYNCHRONOUSLY in the useState initializer (not in
 *  a deferred useEffect), so the default run is already there on the
 *  first paint: during the static-export prerender it runs at build
 *  time and the HTML ships with real numbers, and on hydration the
 *  cached result returns instantly. The compute is deterministic
 *  (seed 42), so server and client render identical values — no
 *  hydration mismatch, no "Computing…" placeholder on the default view.
 *  The run takes ~250ms once and is cached by computeAll() afterwards. */
export function useQfa(): QfaState {
  const [state] = useState<QfaState>(() => {
    try {
      return { data: computeAll(), error: null };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "Computation failed",
      };
    }
  });

  return state;
}

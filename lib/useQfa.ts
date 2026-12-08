"use client";

import { useEffect, useState } from "react";
import { computeAll, type QfaComputed } from "./data";

export interface QfaState {
  data: QfaComputed | null;
  error: string | null;
}

/** Loads the market data and runs the full classical + QAOA compute
 *  once, client-side. Nothing is hardcoded — every number comes from
 *  data.json through lib/qfa.ts. */
export function useQfa(): QfaState {
  const [state, setState] = useState<QfaState>({ data: null, error: null });

  useEffect(() => {
    // Defer the heavy compute so the page shell paints first.
    const t = setTimeout(() => {
      try {
        setState({ data: computeAll(), error: null });
      } catch (e) {
        setState({
          data: null,
          error: e instanceof Error ? e.message : "Computation failed",
        });
      }
    }, 30);
    return () => clearTimeout(t);
  }, []);

  return state;
}

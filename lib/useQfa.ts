"use client";

import { useMemo } from "react";
import { computeAll, QFA_SEED, type QfaComputed } from "./data";

export interface QfaState {
  data: QfaComputed | null;
  error: string | null;
}

/** Runs classical + simulated-QAOA compute for the picked tickers
 *  (default: all). Deterministic seed; cached per ticker subset in
 *  computeAll(), so re-picking a previous set is instant. */
export function useQfa(selected?: string[]): QfaState {
  const key = selected ? selected.join(",") : "";
  return useMemo<QfaState>(() => {
    try {
      return {
        data: computeAll(QFA_SEED, key ? key.split(",") : undefined),
        error: null,
      };
    } catch (e) {
      return {
        data: null,
        error: e instanceof Error ? e.message : "Computation failed",
      };
    }
  }, [key]);
}

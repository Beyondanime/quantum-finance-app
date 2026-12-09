/**
 * Determinism regression test (Bug 1): computeAll() must return identical
 * results on every fresh load, and must match the values verified on the
 * current data snapshot.
 *
 * The module cache is cleared between runs with vi.resetModules() + a
 * fresh dynamic import, which simulates a fresh page load (fresh module
 * state, fresh RNG re-seeded from QFA_SEED).
 *
 * NOTE: the "known values" assertions are tied to the current data
 * snapshot (506 trading days, 2024-12-02 → 2026-12-08). When the live
 * refresh grows data.json, re-verify the values and update the numbers
 * here and the comment on QFA_SEED in lib/data.ts — the seed stays
 * fixed, the values move with the data.
 */
import { describe, expect, it, vi } from "vitest";

async function freshComputeAll() {
  vi.resetModules();
  const m = await import("./data");
  return m.computeAll();
}

type Computed = Awaited<ReturnType<typeof freshComputeAll>>;

function summary(r: Computed) {
  // Everything that must be stable across loads, minus computeMs (timing).
  return {
    classicalMaxSharpeW: r.classical.maxSharpe.w,
    classicalMaxSharpe: r.classical.maxSharpeM.sharpe,
    qaoaBest: r.qaoaBest,
    byRisk: (Object.keys(r.byRisk) as Array<keyof typeof r.byRisk>).map(
      (level) => ({
        level,
        classicalW: r.byRisk[level].classicalW,
        classicalSharpe: r.byRisk[level].classicalM.sharpe,
        qaoaBits: r.byRisk[level].qaoaSel.bits,
        qaoaW: r.byRisk[level].qaoaW,
        qaoaSharpe: r.byRisk[level].qaoaM.sharpe,
      }),
    ),
  };
}

describe("computeAll determinism", () => {
  it("returns identical results across fresh module loads", async () => {
    const r1 = await freshComputeAll();
    const r2 = await freshComputeAll();
    expect(summary(r2)).toEqual(summary(r1));
  }, 60000);

  it("matches the verified values on the current 506-day data", async () => {
    const r = await freshComputeAll();
    expect(r.data.trading_days).toBe(506);
    expect(r.data.start_date).toBe("2024-12-02");
    expect(r.data.end_date).toBe("2026-12-08");
    // Classical max-Sharpe ~0.69, QAOA Medium ~0.56.
    expect(r.classical.maxSharpeM.sharpe).toBeCloseTo(0.69, 2);
    expect(r.byRisk.medium.qaoaM.sharpe).toBeCloseTo(0.56, 2);
    // QAOA Medium subset AAPL/MSFT/SPY.
    expect(r.byRisk.medium.qaoaSel.bits).toEqual([1, 1, 0, 1, 0]);
    // Classical still wins at Medium risk.
    expect(r.byRisk.medium.classicalM.sharpe).toBeGreaterThan(
      r.byRisk.medium.qaoaM.sharpe,
    );
  }, 60000);
});

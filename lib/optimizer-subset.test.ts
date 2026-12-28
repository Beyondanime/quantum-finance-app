import { describe, expect, it } from "vitest";
import { computeAll, DATA } from "./data";

describe("optimizer ticker subset", () => {
  it("optimizes only the picked tickers, weights long-only summing to 1", () => {
    const r = computeAll(42, ["NVDA", "IEF", "SPY"]);
    expect(r.tickers).toEqual(["NVDA", "SPY", "IEF"]); // DATA order kept
    for (const level of ["low", "medium", "high"] as const) {
      for (const w of [r.byRisk[level].classicalW, r.byRisk[level].qaoaW]) {
        expect(w).toHaveLength(3);
        expect(w.every((x) => x >= -1e-9)).toBe(true);
        expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      }
      expect(Number.isFinite(r.byRisk[level].classicalM.sharpe)).toBe(true);
      expect(Number.isFinite(r.byRisk[level].qaoaM.maxDD)).toBe(true);
    }
  });

  it("two-ticker minimum works and one ticker is rejected", () => {
    const r = computeAll(42, ["AAPL", "IEF"]);
    expect(r.tickers).toEqual(["AAPL", "IEF"]);
    expect(() => computeAll(42, ["AAPL"])).toThrow();
    expect(DATA.tickers).toContain("SPY");
  });
});

import { describe, expect, it } from "vitest";
import { BOT, marketRegime, mesContracts, regimeRiskUsd } from "./bot";

describe("bot snapshot", () => {
  it("is paper-only with honest n=0", () => {
    expect(BOT.live_orders).toBe(false);
    expect(BOT.eval).toBe(false);
    for (const s of BOT.strategies) {
      expect(s.n).toBe(0);
      expect(s.expectancy_r).toBeNull();
    }
  });
  it("sizes MES by the $100 rule and skips wide stops", () => {
    expect(mesContracts(10)).toBe(2); // floor(100 / (10*5))
    expect(mesContracts(20)).toBe(1);
    expect(mesContracts(26.5)).toBe(0); // Dec 28 ORB skip case
    expect(mesContracts(0)).toBe(0);
  });
  it("regime is computed from real SPY data", () => {
    const r = marketRegime();
    expect(r.vol10).toBeGreaterThan(0);
    expect(r.vol60).toBeGreaterThan(0);
    expect(["Calm", "Normal", "Volatile"]).toContain(r.label);
    expect(regimeRiskUsd("Volatile")).toBe(50);
    expect(regimeRiskUsd("Calm")).toBe(100);
  });
});

"use client";

import { Fragment, useState } from "react";
import { useQfa } from "@/lib/useQfa";
import {
  ASSET_COLOR,
  ASSET_NAME,
  CLASSICAL_NAME,
  DATA,
  fmtDate,
  money,
} from "@/lib/data";
import type { RiskLevel } from "@/lib/qfa";
import {
  AllocationBars,
  DataBadge,
  LoadingCard,
  MetricCard,
  pct,
} from "@/components/qfa-ui";

function herfindahl(w: number[]): number {
  return w.reduce((a, x) => a + x * x, 0);
}

export default function RiskPage() {
  const { data, error } = useQfa();
  const [risk, setRisk] = useState<RiskLevel>("medium");
  const [amount, setAmount] = useState(10000);

  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;
  const cur = data?.byRisk[risk];
  const m = cur?.classicalM;
  const hhi = cur ? herfindahl(cur.classicalW) : 0;
  const largestIdx = cur
    ? cur.classicalW.indexOf(Math.max(...cur.classicalW))
    : 0;
  const effectiveN = hhi > 0 ? 1 / hhi : 0;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
          Risk — what the example portfolio can lose
        </h1>
        <p className="mt-2 max-w-[680px] text-muted">
          The classical {risk === "medium" ? "max-Sharpe" : risk === "low" ? "min-variance" : "max-return"}{" "}
          portfolio, in plain language. Based on the same real market data as
          the optimizer — Dec 9, 2024 → Dec 7, 2026.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      <section aria-label="Controls" className="mt-6">
        <div className="rounded-[14px] border border-line bg-card p-5">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
            <div>
              <label htmlFor="amount" className="mb-1.5 block text-sm font-semibold">
                Portfolio value (USD)
              </label>
              <input
                id="amount"
                type="number"
                value={amount}
                min={100}
                step={100}
                inputMode="numeric"
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setAmount(isFinite(v) && v > 0 ? v : 10000);
                }}
                className="w-[190px] rounded-lg border border-line bg-card2 px-3.5 py-2.5 font-mono text-[17px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold">
                Risk level
              </label>
              <div className="inline-flex overflow-hidden rounded-lg border border-line" role="group" aria-label="Risk tolerance">
                {(["low", "medium", "high"] as RiskLevel[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRisk(r)}
                    className={`border-l border-line px-5 py-2.5 text-[15px] font-semibold first:border-l-0 ${
                      risk === r ? "bg-accent text-white" : "bg-card2 text-muted hover:text-white"
                    }`}
                  >
                    {r === "low" ? "Low" : r === "medium" ? "Medium" : "High"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {error ? (
        <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-bad">
          Could not compute the risk metrics: {error}
        </div>
      ) : !data || !cur || !m ? (
        <div className="mt-6">
          <LoadingCard label="Computing risk metrics from real market data…" />
        </div>
      ) : (
        <>
          <section aria-label="Risk metrics" className="mt-6">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <MetricCard
                label="How much it swings"
                sub="volatility"
                value={pct(m.vol)}
                tone="plain"
              />
              <MetricCard
                label="Worst drop"
                sub="max drawdown"
                value={pct(m.maxDD)}
                tone="neg"
              />
              <MetricCard
                label="Return for the risk"
                sub="Sharpe ratio"
                value={m.sharpe.toFixed(2)}
                tone={m.sharpe >= 0 ? "pos" : "neg"}
              />
              <MetricCard
                label="Worst drop, in dollars"
                sub={`on ${money(amount)}`}
                value={money(m.maxDD * amount)}
                tone="neg"
              />
            </div>
            <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
              The worst drop is the largest fall from a peak this mix would
              have suffered over Dec 9, 2024 → Dec 7, 2026. On{" "}
              {money(amount)}, that would have been about{" "}
              <b className="text-white">{money(-m.maxDD * amount)}</b> down from
              the peak. That is history, not a promise — the next drop could be
              bigger.
            </p>
          </section>

          <section aria-label="Concentration" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              How concentrated is it?
            </h2>
            <div className="rounded-[14px] border border-line bg-card p-5">
              <div className="grid gap-2 sm:grid-cols-3">
                <MetricCard
                  label="Biggest single holding"
                  sub={ASSET_NAME[data.tickers[largestIdx]]}
                  value={pct(cur.classicalW[largestIdx], 1)}
                  tone="plain"
                />
                <MetricCard
                  label="Effective number of bets"
                  sub="1 = all in one asset"
                  value={effectiveN.toFixed(1)}
                  tone="plain"
                />
                <MetricCard
                  label="In Treasury bonds"
                  sub="the steadying asset"
                  value={pct(cur.classicalW[data.tickers.indexOf("IEF")], 1)}
                  tone="plain"
                />
              </div>
              <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
                {hhi > 0.5
                  ? "This mix leans hard on one or two investments — most of the risk comes from them."
                  : hhi > 0.25
                    ? "This mix is spread across a few investments, but one still dominates."
                    : "This mix is spread out — no single investment dominates the risk."}{" "}
                The classical {CLASSICAL_NAME[risk]} portfolio at {risk} risk
                holds{" "}
                {data.tickers
                  .filter((_, i) => cur.classicalW[i] > 0.005)
                  .map((t) => ASSET_NAME[t])
                  .join(", ")}
                .
              </p>
              <div className="mt-4">
                <AllocationBars w={cur.classicalW} tickers={data.tickers} amount={amount} />
              </div>
            </div>
          </section>

          <section aria-label="Correlation" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              How the holdings move together
            </h2>
            <div className="rounded-[14px] border border-line bg-card p-5">
              <p className="mb-3 text-[14.5px] text-muted">
                When holdings move together, a bad day hits everything at once.
                Treasury bonds barely move with stocks, which is why they
                steady a portfolio.
              </p>
              <div className="overflow-x-auto">
                <div
                  className="inline-grid gap-[3px] text-[12.5px]"
                  style={{ gridTemplateColumns: "repeat(6, auto)" }}
                >
                  <div />
                  {data.tickers.map((t) => (
                    <div key={t} className="min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-bold text-muted">
                      {t}
                    </div>
                  ))}
                  {data.tickers.map((t, i) => (
                    <Fragment key={`row-${t}`}>
                      <div className="rounded-[5px] px-1 py-[7px] text-center font-bold text-muted">
                        {t}
                      </div>
                      {data.tickers.map((u, j) => {
                        const v = data.corr[i][j];
                        const bg =
                          v >= 0
                            ? `rgba(52,211,153,${(0.06 + 0.5 * v).toFixed(2)})`
                            : `rgba(248,113,113,${(0.06 + 0.5 * -v).toFixed(2)})`;
                        return (
                          <div
                            key={`${t}-${u}`}
                            className="min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-mono"
                            style={{ background: bg }}
                          >
                            {v.toFixed(2)}
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[13px] text-muted">
                Correlation of daily returns, {range}. 1 = move together, −1 =
                move opposite, 0 = unrelated.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

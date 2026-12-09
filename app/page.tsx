"use client";

import Link from "next/link";
import { useState } from "react";
import { useQfa } from "@/lib/useQfa";
import { ASSET_NAME, DATA, fmtDate, money } from "@/lib/data";
import type { RiskLevel } from "@/lib/qfa";
import { DataBadge, LoadingCard, pct } from "@/components/qfa-ui";
import EquityCurve, { equitySeries } from "@/components/EquityCurve";

const RISKS: { key: RiskLevel; label: string }[] = [
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
];

const AMOUNT_CHIPS = [1000, 10000, 50000];

/** Tiny sparkline from a price series (downsampled to ≤48 points). */
function Sparkline({
  values,
  stroke,
}: {
  values: number[];
  stroke: string;
}) {
  const step = Math.max(1, Math.floor(values.length / 48));
  const pts: number[] = [];
  for (let i = 0; i < values.length; i += step) pts.push(values[i]);
  if (pts[pts.length - 1] !== values[values.length - 1])
    pts.push(values[values.length - 1]);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const W = 120;
  const H = 36;
  const X = (k: number) => (k / Math.max(1, pts.length - 1)) * W;
  const Y = (v: number) =>
    3 + (1 - (v - min) / Math.max(1e-9, max - min)) * (H - 6);
  const line = pts
    .map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Home() {
  const { data, error } = useQfa();
  const [risk, setRisk] = useState<RiskLevel>("medium");
  const [amountText, setAmountText] = useState("10000");
  // Digits only; falls back to $10,000 while the field is empty.
  const amount = Math.max(
    1,
    parseInt(amountText.replace(/[^0-9]/g, ""), 10) || 10000,
  );
  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;

  const cur = data?.byRisk[risk];
  const tickers = data?.tickers ?? DATA.tickers;

  // Headline numbers for the selected risk level + amount, from the
  // same real equity walk the chart draws.
  const classicalSeries = cur
    ? equitySeries(cur.classicalW, tickers, amount)
    : null;
  const endValue = classicalSeries
    ? classicalSeries[classicalSeries.length - 1]
    : null;
  const gain = endValue != null ? endValue - amount : null;
  const gainPct = endValue != null ? endValue / amount - 1 : null;

  const classicalWins =
    cur && cur.classicalM.sharpe > cur.qaoaM.sharpe + 1e-9;

  // --- Mini previews for the tool cards (all real computed values) ---
  const topWeights = cur
    ? tickers
        .map((t, i) => ({ t, w: cur.classicalW[i] }))
        .filter((x) => x.w > 0.005)
        .sort((a, b) => b.w - a.w)
    : [];
  const bestAsset = tickers.reduce(
    (best, t) =>
      DATA.stats[t].total_return > DATA.stats[best].total_return ? t : best,
    tickers[0],
  );
  const qaoaSubset = cur
    ? tickers.filter((_, i) => cur.qaoaSel.bits[i] === 1)
    : [];
  // A uniform −10% market move drops any portfolio exactly 10% —
  // the same hypothetical math as the Scenarios page.
  const shockValue = amount * 0.9;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[32px] font-extrabold leading-tight tracking-tight">
          Quantum <span className="text-accentdim">Finance</span> Analytics
        </h1>
        <p className="mt-2 max-w-[680px] text-[16.5px] text-muted">
          An example portfolio, optimized two ways — the classic way and a
          quantum way — on real market data. A research comparison, not a way
          to pick winning stocks.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      {/* Interactive control + chart stage — numbers first, no waiting. */}
      <section aria-label="Portfolio" className="mt-7">
        {error ? (
          <div className="rounded-2xl border border-line bg-card p-6 text-bad">
            Could not compute the comparison: {error}
          </div>
        ) : !cur || endValue == null || gain == null || gainPct == null ? (
          <LoadingCard label="Computing the classical vs quantum comparison from real market data…" />
        ) : (
          <div className="rounded-2xl border border-[#26262A] bg-[#1C1C1E] p-5 sm:p-6">
            {/* Controls */}
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <div>
                <label
                  htmlFor="capital"
                  className="text-[13px] font-semibold text-muted"
                >
                  Starting capital
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="flex items-center rounded-full border border-line bg-card px-3 py-2">
                    <span className="text-[15px] font-bold text-muted">$</span>
                    <input
                      id="capital"
                      type="text"
                      inputMode="numeric"
                      value={amountText}
                      onChange={(e) =>
                        setAmountText(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      aria-label="Starting capital in dollars"
                      className="w-[104px] bg-transparent px-1 text-[15px] font-bold tabular-nums outline-none"
                    />
                  </span>
                  <span className="inline-flex flex-wrap gap-1.5">
                    {AMOUNT_CHIPS.map((v) => (
                      <button
                        key={v}
                        onClick={() => setAmountText(String(v))}
                        className={`rounded-full px-3 py-2 text-[13px] font-bold ${
                          amount === v
                            ? "bg-accent text-black"
                            : "border border-line bg-card2 text-white hover:border-accent"
                        }`}
                      >
                        ${v >= 1000 ? `${v / 1000}k` : v}
                      </button>
                    ))}
                  </span>
                </div>
              </div>
              <div>
                <div
                  className="text-[13px] font-semibold text-muted"
                  id="risk-label"
                >
                  Risk level
                </div>
                <div
                  className="mt-1.5 inline-flex gap-1.5"
                  role="group"
                  aria-labelledby="risk-label"
                >
                  {RISKS.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setRisk(r.key)}
                      aria-pressed={risk === r.key}
                      className={`rounded-full px-4 py-2 text-[14px] font-bold ${
                        risk === r.key
                          ? "bg-accent text-black"
                          : "border border-line bg-card2 text-white hover:border-accent"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Headline metric */}
            <div className="mt-6">
              <div className="text-[13px] font-semibold text-muted">
                Classical portfolio · {RISKS.find((r) => r.key === risk)?.label}{" "}
                risk · {range}
              </div>
              <div className="mt-1 text-[44px] font-extrabold leading-none tracking-tight tabular-nums">
                {money(endValue)}
              </div>
              <div
                className={`mt-2 text-[16px] font-bold ${gain >= 0 ? "text-good" : "text-bad"}`}
              >
                {gain >= 0 ? "▲ " : "▼ "}
                {money(gain)} ({gainPct >= 0 ? "+" : ""}
                {(gainPct * 100).toFixed(2)}% on {money(amount)})
              </div>
              <div className="mt-1 text-[15px] font-bold">
                {classicalWins
                  ? "Classical wins on risk-adjusted return."
                  : "QAOA has the higher Sharpe at this risk setting."}
              </div>
            </div>

            {/* Crisp Sharpe / drawdown comparison, next to the chart */}
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-line bg-card p-3">
                <div className="text-[12px] text-muted">Classical Sharpe</div>
                <div className="mt-0.5 text-[22px] font-extrabold tabular-nums">
                  {cur.classicalM.sharpe.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-card p-3">
                <div className="text-[12px] text-muted">QAOA Sharpe</div>
                <div className="mt-0.5 text-[22px] font-extrabold tabular-nums">
                  {cur.qaoaM.sharpe.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-card p-3">
                <div className="text-[12px] text-muted">
                  Classical worst drop
                </div>
                <div className="mt-0.5 text-[22px] font-extrabold tabular-nums text-bad">
                  {pct(cur.classicalM.maxDD)}
                </div>
              </div>
              <div className="rounded-xl border border-line bg-card p-3">
                <div className="text-[12px] text-muted">QAOA worst drop</div>
                <div className="mt-0.5 text-[22px] font-extrabold tabular-nums text-bad">
                  {pct(cur.qaoaM.maxDD)}
                </div>
              </div>
            </div>

            {/* Live chart */}
            <div className="mt-6">
              <h2 className="mb-3 text-xl font-bold tracking-tight">
                How the {money(amount)} moved
              </h2>
              <EquityCurve
                classicalW={cur.classicalW}
                qaoaW={cur.qaoaW}
                tickers={tickers}
                amount={amount}
              />
            </div>

            <div className="mt-5">
              <Link
                href="/optimizer"
                className="inline-block rounded-full bg-accent px-5 py-3 text-[15px] font-bold text-black"
              >
                See the full comparison
              </Link>
            </div>
          </div>
        )}
      </section>

      <section aria-label="Tools" className="mt-8">
        <h2 className="mb-3 text-xl font-bold tracking-tight">
          What you can do here
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/optimizer"
            className="block rounded-2xl border border-line bg-card p-5 hover:border-accent"
          >
            <div className="text-[17px] font-bold">Optimizer</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              The example portfolio, optimized two ways — side by side, with
              the honest verdict first.
            </p>
            <div className="mt-3 text-[14px] font-bold">
              {topWeights.length > 0 ? (
                topWeights
                  .map((x) => `${x.t} ${(x.w * 100).toFixed(1)}%`)
                  .join(" · ")
              ) : (
                <span className="text-muted">—</span>
              )}
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              Classical top weights · {RISKS.find((r) => r.key === risk)?.label}{" "}
              risk
            </div>
            <span className="mt-3 inline-block text-sm font-bold text-accentdim">
              Open →
            </span>
          </Link>

          <Link
            href="/stocks"
            className="block rounded-2xl border border-line bg-card p-5 hover:border-accent"
          >
            <div className="text-[17px] font-bold">Stocks</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              How each of the five investments has done, with price charts and
              how they move together.
            </p>
            <div className="mt-3">
              <Sparkline
                values={DATA.prices[bestAsset]}
                stroke="#00C805"
              />
            </div>
            <div className="mt-1.5 text-[14px] font-bold">
              {ASSET_NAME[bestAsset]} {pct(DATA.stats[bestAsset].total_return)}{" "}
              total
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              Best total return · {DATA.trading_days} trading days
            </div>
            <span className="mt-3 inline-block text-sm font-bold text-accentdim">
              Open →
            </span>
          </Link>

          <Link
            href="/risk"
            className="block rounded-2xl border border-line bg-card p-5 hover:border-accent"
          >
            <div className="text-[17px] font-bold">Risk</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              What the example portfolio can lose: how much it swings, the
              worst drop, and how concentrated it is.
            </p>
            <div className="mt-3 text-[14px] font-bold">
              Worst drop{" "}
              <span className="text-bad">
                {cur ? pct(cur.classicalM.maxDD) : "—"}
              </span>
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              Classical · {cur ? `swings ${pct(cur.classicalM.vol)} a year` : ""}
            </div>
            <span className="mt-3 inline-block text-sm font-bold text-accentdim">
              Open →
            </span>
          </Link>

          <Link
            href="/scenarios"
            className="block rounded-2xl border border-line bg-card p-5 hover:border-accent"
          >
            <div className="text-[17px] font-bold">Scenarios</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              What-if sliders: what happens if the market falls 10%, or one
              stock drops 20%? Hypothetical — not a prediction.
            </p>
            <div className="mt-3 text-[14px] font-bold">
              −10% market shock → {money(shockValue)}
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              On {money(amount)} · try your own shocks inside
            </div>
            <span className="mt-3 inline-block text-sm font-bold text-accentdim">
              Open →
            </span>
          </Link>

          <Link
            href="/quantum"
            className="block rounded-2xl border border-line bg-card p-5 hover:border-accent"
          >
            <div className="text-[17px] font-bold">Quantum</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              What QAOA actually is, how 5 qubits pick a portfolio, and why
              the classic method still wins at five assets.
            </p>
            <div className="mt-3 text-[14px] font-bold">
              {qaoaSubset.length > 0 ? qaoaSubset.join(" · ") : "—"}
            </div>
            <div className="mt-0.5 text-[12.5px] text-faint">
              QAOA picks these · top state{" "}
              {cur ? pct(cur.qaoaSel.prob, 1) : "—"} likely
            </div>
            <span className="mt-3 inline-block text-sm font-bold text-accentdim">
              Open →
            </span>
          </Link>
        </div>
      </section>

      <section aria-label="How it works" className="mt-8">
        <h2 className="mb-3 text-xl font-bold tracking-tight">
          How it works, in short
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-card p-5">
            <div className="text-[13px] font-bold text-accentdim">STEP 1</div>
            <div className="mt-1 text-[16px] font-bold">Classical</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Looks at how each investment has moved day to day, then searches
              every possible mix to find the best one for your risk level.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5">
            <div className="text-[13px] font-bold text-accentdim">STEP 2</div>
            <div className="mt-1 text-[16px] font-bold">QAOA</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              One qubit per investment, run at p = 3 layers. It picks{" "}
              <i>which</i> investments to include, then splits evenly — it
              never sets the weights.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5">
            <div className="text-[13px] font-bold text-accentdim">STEP 3</div>
            <div className="mt-1 text-[16px] font-bold">Same score</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Both portfolios are scored with the identical metric function, so
              the comparison is apples-to-apples.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

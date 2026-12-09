"use client";

import { useState } from "react";
import { useQfa } from "@/lib/useQfa";
import { ASSET_NAME, DATA, fmtDate, money } from "@/lib/data";
import type { RiskLevel } from "@/lib/qfa";
import {
  AllocationBars,
  DataBadge,
  LoadingCard,
  MetricCard,
  pct,
} from "@/components/qfa-ui";
import ScenarioCurve from "@/components/ScenarioCurve";

export default function ScenariosPage() {
  const { data, error } = useQfa();
  const [risk, setRisk] = useState<RiskLevel>("medium");
  const [amount, setAmount] = useState(10000);
  const [marketMove, setMarketMove] = useState(0); // % applied to all assets
  const [stockIdx, setStockIdx] = useState(2); // NVDA default
  const [stockDrop, setStockDrop] = useState(0); // extra % move on one stock
  const [preset, setPreset] = useState<string | null>(null);

  // Fed decision presets: each one just sets the two sliders below, with
  // Treasury bonds (IEF) moving extra — the same hypothetical math as the
  // sliders, so the numbers stay honest and adjustable. Moves are
  // illustrative assumptions, not predictions.
  const iefIdx = data ? data.tickers.indexOf("IEF") : 4;
  const FED_PRESETS = [
    {
      id: "hike",
      label: "Hike +25bp — what markets expect",
      market: -2,
      iefExtra: -1,
      note: "Rates up → bond prices down, stocks dip.",
    },
    {
      id: "hold",
      label: "Hold — no change",
      market: 0,
      iefExtra: 0,
      note: "Nothing moves. The calm case.",
    },
    {
      id: "cut",
      label: "Cut −25bp — a surprise",
      market: 2,
      iefExtra: 1,
      note: "Rates down → bond prices up, stocks rally.",
    },
  ];
  function applyPreset(p: (typeof FED_PRESETS)[number]) {
    setMarketMove(p.market);
    setStockIdx(iefIdx);
    setStockDrop(p.iefExtra);
    setPreset(p.id);
  }

  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;
  const cur = data?.byRisk[risk];

  // Hypothetical value: each holding moves by the market move, plus the
  // chosen stock moves an extra amount on top.
  function hypothetical() {
    if (!cur || !data) return null;
    const moves = data.tickers.map((_, i) => {
      const m = marketMove / 100;
      return i === stockIdx ? (1 + m) * (1 + stockDrop / 100) - 1 : m;
    });
    const perAsset = data.tickers.map((t, i) => {
      const before = cur.classicalW[i] * amount;
      const after = before * (1 + moves[i]);
      return { t, before, after, move: moves[i] };
    });
    const before = amount;
    const after = perAsset.reduce((a, p) => a + p.after, 0);
    return { perAsset, before, after, change: after - before, changePct: after / before - 1 };
  }

  const hypo = hypothetical();

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
          Scenarios — what if…?
        </h1>
        <p className="mt-2 max-w-[680px] text-muted">
          Move the sliders and see what would happen to the example portfolio.
          These are <b className="text-white">hypothetical scenarios, not
          predictions</b> — they show how sensitive the portfolio is, using
          its real weights from {range}.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      <section aria-label="Fed decision presets" className="mt-6">
        <div className="rounded-2xl border border-[#26262A] bg-[#1C1C1E] p-5">
          <h2 className="text-[17px] font-bold tracking-tight">
            Fed decision — tomorrow, Wed Dec 9, 1:00pm CT
          </h2>
          <p className="mt-1.5 max-w-[680px] text-[14.5px] leading-relaxed text-muted">
            The Fed announces its rate decision at 1:00pm CT (press conference
            1:30pm CT). Rates are 3.75–4.00% now and markets are pricing a
            25bp hike to 4.00–4.25%. Pick a case — it just sets the sliders
            below, with Treasury bonds (IEF) moving extra. These are{" "}
            <b className="text-white">illustrative assumptions, not predictions</b>;
            move the sliders after picking one to test your own numbers.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {FED_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p)}
                title={p.note}
                className={`rounded-full border px-4 py-2.5 text-left text-[14px] font-semibold ${
                  preset === p.id
                    ? "border-accent bg-accent text-black"
                    : "border-line bg-card2 text-white hover:border-accent"
                }`}
              >
                {p.label}
                <span className={`block text-[12.5px] font-normal ${preset === p.id ? "text-black/70" : "text-muted"}`}>
                  {p.note}
                </span>
              </button>
            ))}
          </div>
          {preset && (
            <p className="mt-3 text-[13.5px] text-muted">
              Showing the “{FED_PRESETS.find((p) => p.id === preset)?.label}” case.
              Nudging either slider below clears it so you can build your own.
            </p>
          )}
        </div>
      </section>

      <section aria-label="Controls" className="mt-6">
        <div className="rounded-2xl border border-line bg-card p-5">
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
              <div className="inline-flex flex-wrap gap-1" role="group" aria-label="Risk tolerance">
                {(["low", "medium", "high"] as RiskLevel[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRisk(r)}
                    className={`rounded-full px-4 py-2 text-[14px] font-bold ${
                      risk === r ? "bg-accent text-black" : "text-good hover:text-white"
                    }`}
                  >
                    {r === "low" ? "Low" : r === "medium" ? "Medium" : "High"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <label htmlFor="market" className="mb-1.5 block text-sm font-semibold">
                The whole market moves{" "}
                <span className={`font-mono ${marketMove >= 0 ? "text-good" : "text-bad"}`}>
                  {marketMove > 0 ? "+" : ""}
                  {marketMove}%
                </span>
              </label>
              <input
                id="market"
                type="range"
                min={-30}
                max={30}
                step={1}
                value={marketMove}
                onChange={(e) => { setMarketMove(parseInt(e.target.value, 10)); setPreset(null); }}
                className="w-full accent-[#00C805]"
              />
              <div className="flex justify-between text-[12px] text-faint">
                <span>−30% (crash)</span>
                <span>0%</span>
                <span>+30% (rally)</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-3">
                <label htmlFor="stock" className="text-sm font-semibold">
                  One stock moves extra:
                </label>
                <select
                  id="stock"
                  value={stockIdx}
                  onChange={(e) => { setStockIdx(parseInt(e.target.value, 10)); setPreset(null); }}
                  className="rounded-lg border border-line bg-card2 px-2.5 py-1.5 text-sm font-semibold text-white"
                >
                  {data?.tickers.map((t, i) => (
                    <option key={t} value={i}>
                      {ASSET_NAME[t]} ({t})
                    </option>
                  ))}
                </select>
                <span className={`font-mono text-sm ${stockDrop >= 0 ? "text-good" : "text-bad"}`}>
                  {stockDrop > 0 ? "+" : ""}
                  {stockDrop}%
                </span>
              </div>
              <input
                id="stockdrop"
                type="range"
                min={-50}
                max={50}
                step={1}
                value={stockDrop}
                onChange={(e) => { setStockDrop(parseInt(e.target.value, 10)); setPreset(null); }}
                className="w-full accent-[#00C805]"
                aria-label="Chosen stock extra move"
              />
              <div className="flex justify-between text-[12px] text-faint">
                <span>−50% (halves)</span>
                <span>0%</span>
                <span>+50%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error ? (
        <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-bad">
          Could not compute the scenario: {error}
        </div>
      ) : !data || !cur || !hypo ? (
        <div className="mt-6">
          <LoadingCard label="Loading the example portfolio…" />
        </div>
      ) : (
        <>
          <section aria-label="Result" className="mt-6">
            <div className="rounded-2xl border border-[#26262A] bg-[#1C1C1E] p-6">
              <div className="text-[24px] font-extrabold leading-snug tracking-tight sm:text-[27px]">
                {money(hypo.before)} → {money(hypo.after)}
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                {hypo.change >= 0 ? "Up " : "Down "}
                <b className={hypo.change >= 0 ? "text-good" : "text-bad"}>
                  {money(Math.abs(hypo.change))} ({pct(hypo.changePct)})
                </b>{" "}
                in this scenario — the market moves {marketMove > 0 ? "+" : ""}
                {marketMove}%
                {stockDrop !== 0
                  ? ` and ${ASSET_NAME[data.tickers[stockIdx]]} moves an extra ${stockDrop > 0 ? "+" : ""}${stockDrop}%`
                  : ""}
                . Hypothetical: it applies those moves to today&apos;s weights
                all at once. Real markets don&apos;t move like this, and this
                is not a prediction.
              </p>
              <div className="mt-5">
                <ScenarioCurve
                  weights={cur.classicalW}
                  tickers={data.tickers}
                  amount={amount}
                  changePct={hypo.changePct}
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <MetricCard label="Before" value={money(hypo.before)} tone="plain" />
                <MetricCard label="After" value={money(hypo.after)} tone="plain" />
                <MetricCard
                  label="Change"
                  value={money(hypo.change)}
                  tone={hypo.change >= 0 ? "pos" : "neg"}
                />
              </div>
            </div>
          </section>

          <section aria-label="Breakdown" className="mt-6">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              Where the change comes from
            </h2>
            <div className="rounded-2xl border border-line bg-card p-5">
              <div className="overflow-x-auto">
                <table className="w-full text-[14.5px]">
                  <thead>
                    <tr className="text-left text-[12.5px] uppercase tracking-wide text-muted">
                      <th className="pb-2.5 pr-3">Holding</th>
                      <th className="pb-2.5 pr-3 text-right">Move</th>
                      <th className="pb-2.5 pr-3 text-right">Before</th>
                      <th className="pb-2.5 text-right">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hypo.perAsset.map((p) => (
                      <tr key={p.t} className="border-t border-line">
                        <td className="py-2.5 pr-3">
                          {ASSET_NAME[p.t]}{" "}
                          <span className="text-faint">({p.t})</span>
                        </td>
                        <td className={`py-2.5 pr-3 text-right font-mono ${p.move >= 0 ? "text-good" : "text-bad"}`}>
                          {p.move >= 0 ? "+" : ""}
                          {pct(p.move)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono">{money(p.before)}</td>
                        <td className="py-2.5 text-right font-mono">{money(p.after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
                Notice how much of the swing comes from the biggest holding:
                at {risk} risk the portfolio is{" "}
                {(cur.classicalW[data.tickers.indexOf("AAPL")] * 100).toFixed(1)}
                % Apple, so an Apple move hits hardest. That&apos;s why the
                Risk page matters — concentration is what turns a stock move
                into a portfolio move.
              </p>
            </div>
          </section>

          <section aria-label="Current mix" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              The portfolio these scenarios use
            </h2>
            <div className="rounded-2xl border border-line bg-card p-5">
              <p className="mb-3 text-[14.5px] text-muted">
                Classical {risk === "medium" ? "max-Sharpe" : risk === "low" ? "min-variance" : "max-return"} mix
                at {risk} risk, from the optimizer.
              </p>
              <AllocationBars w={cur.classicalW} tickers={data.tickers} amount={amount} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

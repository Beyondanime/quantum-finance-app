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
  MetricsRow,
  pct,
} from "@/components/qfa-ui";
import FrontierChart from "@/components/FrontierChart";
import EquityCurve from "@/components/EquityCurve";

export default function OptimizerPage() {
  const [selected, setSelected] = useState<string[]>([...DATA.tickers]);
  const { data, error } = useQfa(selected);
  const [risk, setRisk] = useState<RiskLevel>("medium");
  const [amount, setAmount] = useState(10000);

  function toggleTicker(t: string) {
    setSelected((prev) => {
      if (prev.includes(t)) {
        if (prev.length <= 2) return prev; // need at least two to optimize
        return prev.filter((x) => x !== t);
      }
      return DATA.tickers.filter((x) => x === t || prev.includes(x));
    });
  }

  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;
  const cur = data?.byRisk[risk];

  function verdictParts() {
    if (!data || !cur) return { headline: "", body: "" };
    const c = cur.classicalM;
    const q = cur.qaoaM;
    const parts: string[] = [];
    if (c.sharpe > q.sharpe + 1e-9) {
      parts.push(
        `Classical wins on risk-adjusted return — Sharpe ${c.sharpe.toFixed(2)} vs ${q.sharpe.toFixed(2)}.`,
      );
    } else if (q.sharpe > c.sharpe + 1e-9) {
      parts.push(
        `QAOA has the higher Sharpe at this risk setting — ${q.sharpe.toFixed(2)} vs ${c.sharpe.toFixed(2)}. But the classical portfolio shown here is the ${CLASSICAL_NAME[risk]} portfolio, chosen for ${
          risk === "low" ? "minimum risk" : "maximum return"
        }, not for maximum Sharpe.`,
      );
    } else {
      parts.push(`It is a tie on Sharpe — both ${c.sharpe.toFixed(2)}.`);
    }
    const volPhrase =
      q.vol < c.vol
        ? `less volatile (${pct(q.vol)} vs ${pct(c.vol)})`
        : `more volatile (${pct(q.vol)} vs ${pct(c.vol)})`;
    const ddPhrase =
      q.maxDD > c.maxDD
        ? `a smaller drawdown (${pct(q.maxDD)} vs ${pct(c.maxDD)})`
        : `a bigger drawdown (${pct(q.maxDD)} vs ${pct(c.maxDD)})`;
    let second = `QAOA's portfolio is ${volPhrase} with ${ddPhrase}.`;
    if (q.sharpe < c.sharpe - 1e-9) second += " It earns less for the risk it takes.";
    parts.push(second);
    parts.push(
      `Best Sharpe available (classical max-Sharpe): ${data.classical.maxSharpeM.sharpe.toFixed(2)}. QAOA's best across all risk levels: ${data.qaoaBest.toFixed(2)}. Classical searches every weight combination; QAOA only picks which assets to include and equal-weights them. At five assets, classical wins or ties — this is a research comparison, not an edge.`,
    );
    const first = parts[0];
    const dotIdx = first.indexOf(". ");
    const headline = dotIdx === -1 ? first : first.slice(0, dotIdx + 1);
    const body = (dotIdx === -1 ? [] : [first.slice(dotIdx + 2)])
      .concat(parts.slice(1))
      .join(" ");
    return { headline, body };
  }

  const verdict = verdictParts();
  const clsWin = cur ? cur.classicalM.sharpe > cur.qaoaM.sharpe + 1e-9 : false;
  const qaoaWin = cur ? cur.qaoaM.sharpe > cur.classicalM.sharpe + 1e-9 : false;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
          Optimizer — classical vs quantum
        </h1>
        <p className="mt-2 max-w-[680px] text-muted">
          A $10,000 example portfolio, optimized two ways on real market data.
          A research comparison, not financial advice and not a way to pick winning stocks. The quantum side is a simulation — no quantum hardware, no proven quantum advantage.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      <section aria-label="Controls" className="mt-6">
        <div className="rounded-2xl border border-line bg-card p-5">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-5">
            <div>
              <label htmlFor="amount" className="mb-1.5 block text-sm font-semibold">
                How much are you investing? (USD)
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
                How much risk are you comfortable with?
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
          <div className="mt-5">
            <span className="mb-1.5 block text-sm font-semibold">
              Pick your investments (at least two)
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pick investments">
              {DATA.tickers.map((t) => {
                const on = selected.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => toggleTicker(t)}
                    aria-pressed={on}
                    className={`rounded-full border px-3.5 py-2 text-[13.5px] font-bold ${
                      on
                        ? "border-accent bg-accent text-black"
                        : "border-line text-muted hover:text-white"
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-[8px] w-[8px] rounded-full align-[1px]"
                      style={{ background: ASSET_COLOR[t] }}
                    />
                    {ASSET_NAME[t]} ({t})
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[13px] text-faint">
              {selected.length} picked — both methods re-optimize on just
              these. Treasury bonds are IEF, a bond fund proxy.
            </p>
          </div>
          <p className="mt-2.5 text-[13px] text-faint">
            {data
              ? `Computed in ${data.computeMs} ms · Based on real market data, ${range} · Yahoo Finance`
              : "Computing…"}
          </p>
        </div>
      </section>

      {error ? (
        <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-bad">
          Could not compute the comparison: {error}
        </div>
      ) : !data || !cur ? (
        <div className="mt-6">
          <LoadingCard label="Computing the classical vs quantum comparison from real market data…" />
        </div>
      ) : (
        <>
          <section aria-label="Compare risk levels" className="mt-6">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              Compare risk levels
            </h2>
            <p className="mb-3 max-w-[720px] text-[14.5px] text-muted">
              The same {money(amount)}, optimized classically at each risk
              level. Tap a card to see that level&apos;s full comparison below.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["low", "medium", "high"] as RiskLevel[]).map((r) => {
                const m = data.byRisk[r].classicalM;
                const active = risk === r;
                return (
                  <button
                    key={r}
                    onClick={() => setRisk(r)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-5 text-left transition-colors ${
                      active
                        ? "border-accent bg-[#1C1C1E] ring-1 ring-accent"
                        : "border-line bg-card hover:border-accent/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[17px] font-extrabold tracking-tight">
                        {r === "low" ? "Low" : r === "medium" ? "Medium" : "High"}
                      </span>
                      {active && (
                        <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-black">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] text-faint">
                      Classical · {CLASSICAL_NAME[r]}
                    </div>
                    <div className="mt-3 text-[30px] font-extrabold leading-none tracking-tight tabular-nums">
                      {m.sharpe.toFixed(2)}
                      <span className="ml-1.5 text-[13px] font-semibold text-muted">
                        Sharpe
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-muted">
                      <span>
                        Return{" "}
                        <b className={`font-mono ${m.ret >= 0 ? "text-good" : "text-bad"}`}>
                          {pct(m.ret)}
                        </b>
                      </span>
                      <span>
                        Volatility{" "}
                        <b className="font-mono text-white">{pct(m.vol)}</b>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-label="Verdict" className="mt-6">
            <div className="rounded-2xl border border-[#26262A] bg-[#1C1C1E] p-6">
              <div className="text-[24px] font-extrabold leading-snug tracking-tight sm:text-[27px]">
                {verdict.headline}
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                {verdict.body}
              </p>
            </div>
          </section>

          <section aria-label="Portfolios" className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-card p-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#2C2C2E] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#FFFFFF]">
                  Classic method
                </span>
                {clsWin && (
                  <span className="rounded-full border border-[#1d5c3a] bg-[#0d2b1f] px-2.5 py-1 text-[11.5px] font-extrabold uppercase tracking-wide text-good">
                    Winner
                  </span>
                )}
              </div>
              <div className="mt-2.5 text-[13px] text-faint">
                Markowitz · {CLASSICAL_NAME[risk]}
              </div>
              <p className="mb-4 mt-2 text-[14.5px] leading-relaxed text-muted">
                Tries every possible mix of your picked investments and picks the
                best one for your risk level.
              </p>
              <MetricsRow m={cur.classicalM} />
              <AllocationBars w={cur.classicalW} tickers={data.tickers} amount={amount} />
            </div>

            <div className="rounded-2xl border border-[#26262A] bg-card p-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#26262A] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-accentdim">
                  Quantum-style (simulated)
                </span>
                {qaoaWin && (
                  <span className="rounded-full border border-[#1d5c3a] bg-[#0d2b1f] px-2.5 py-1 text-[11.5px] font-extrabold uppercase tracking-wide text-good">
                    Winner
                  </span>
                )}
              </div>
              <div className="mt-2.5 text-[13px] text-faint">
                QAOA · p={cur.qaoaSel.layers}, {data.tickers.length} qubits · simulated on a normal computer, not quantum hardware
              </div>
              <p className="mb-4 mt-2 text-[14.5px] leading-relaxed text-muted">
                The quantum method picks which investments to include, then
                splits your money evenly between them.
              </p>
              <MetricsRow m={cur.qaoaM} />
              <AllocationBars w={cur.qaoaW} tickers={data.tickers} amount={amount} />
              <p className="mt-3.5 border-t border-line pt-3.5 text-[13.5px] leading-relaxed text-muted">
                Quantum picked:{" "}
                <b className="text-white">
                  {data.tickers
                    .filter((_, i) => cur.qaoaSel.bits[i])
                    .map((t) => ASSET_NAME[t])
                    .join(", ")}
                </b>{" "}
                · it was{" "}
                <b className="text-white">
                  {(cur.qaoaSel.prob * 100).toFixed(1)}%
                </b>{" "}
                sure about this mix.
              </p>
            </div>
          </section>

          <section aria-label="Weight comparison" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              Weight comparison
            </h2>
            <p className="mb-3 max-w-[720px] text-[14.5px] text-muted">
              How much of each investment each method holds, at the{" "}
              {risk === "low" ? "Low" : risk === "medium" ? "Medium" : "High"}{" "}
              risk level, out of {money(amount)}.{" "}
              {(() => {
                const cOver = data.tickers.filter(
                  (_, i) => cur.classicalW[i] > cur.qaoaW[i] + 1e-9,
                );
                const qOver = data.tickers.filter(
                  (_, i) => cur.qaoaW[i] > cur.classicalW[i] + 1e-9,
                );
                return (
                  <>
                    Classical overweights{" "}
                    <b className="text-white">
                      {cOver.length ? cOver.join(", ") : "nothing"}
                    </b>
                    ; QAOA overweights{" "}
                    <b className="text-white">
                      {qOver.length ? qOver.join(", ") : "nothing"}
                    </b>
                    .
                  </>
                );
              })()}
            </p>
            <div className="rounded-2xl border border-line bg-card p-5">
              {data.tickers.map((t, i) => {
                const cw = cur.classicalW[i];
                const qw = cur.qaoaW[i];
                const cHigher = cw > qw + 1e-9;
                const qHigher = qw > cw + 1e-9;
                const rows: {
                  label: string;
                  w: number;
                  higher: boolean;
                  dimmed: boolean;
                }[] = [
                  { label: "Classical", w: cw, higher: cHigher, dimmed: false },
                  { label: "QAOA", w: qw, higher: qHigher, dimmed: true },
                ];
                return (
                  <div key={t} className="border-b border-line py-3.5 last:border-b-0 last:pb-0 first:pt-0">
                    <div className="mb-2 text-[14px] font-bold">
                      <span
                        className="mr-1.5 inline-block h-[9px] w-[9px] rounded-full align-[1px]"
                        style={{ background: ASSET_COLOR[t] }}
                      />
                      {ASSET_NAME[t]}{" "}
                      <span className="text-xs font-medium text-faint">{t}</span>
                    </div>
                    {rows.map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center gap-2 py-1 text-[13px] sm:text-sm"
                      >
                        <span className="w-[74px] shrink-0 font-semibold text-muted">
                          {row.label}
                        </span>
                        <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-md bg-card2">
                          <span
                            className="block h-full rounded-md"
                            style={{
                              width: `${(row.w * 100).toFixed(1)}%`,
                              background: ASSET_COLOR[t],
                              opacity: row.dimmed ? 0.55 : 1,
                            }}
                          />
                        </span>
                        <span className="w-[52px] shrink-0 text-right font-mono font-bold">
                          {(row.w * 100).toFixed(1)}%
                        </span>
                        <span className="w-[84px] shrink-0 text-right font-mono text-muted">
                          {money(row.w * amount)}
                        </span>
                        <span className="w-[62px] shrink-0 text-right">
                          {row.higher && (
                            <span className="inline-block rounded-full bg-[#0d2b1f] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-good">
                              Higher
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="How they compare" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">How they compare</h2>
            <p className="mb-3 max-w-[720px] text-[14.5px] text-muted">
              Sharpe ratio = return for the risk you take. Volatility = how
              much the value swings. Max drawdown = the worst drop from a peak.
            </p>
            <div className="overflow-x-auto rounded-2xl border border-line bg-card p-5">
              <table className="w-full text-[14.5px]">
                <thead>
                  <tr className="text-left text-[12.5px] uppercase tracking-wide text-muted">
                    <th className="pb-2.5 pr-3 font-semibold">Metric</th>
                    <th className="pb-2.5 pr-3 text-right font-semibold">Classical</th>
                    <th className="pb-2.5 pr-3 text-right font-semibold">QAOA</th>
                    <th className="pb-2.5 text-right font-semibold">Winner</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Sharpe ratio", cur.classicalM.sharpe, cur.qaoaM.sharpe, (v: number) => v.toFixed(2), true],
                      ["Expected return", cur.classicalM.ret, cur.qaoaM.ret, (v: number) => pct(v), true],
                      ["Volatility", cur.classicalM.vol, cur.qaoaM.vol, (v: number) => pct(v), false],
                      ["Max drawdown", cur.classicalM.maxDD, cur.qaoaM.maxDD, (v: number) => pct(v), true],
                    ] as const
                  ).map(([label, cv, qv, fmt, betterHigh]) => {
                    const cw = betterHigh ? cv > qv : cv < qv;
                    const qw = betterHigh ? qv > cv : qv < cv;
                    return (
                      <tr key={label} className="border-t border-line">
                        <td className="py-2.5 pr-3">{label}</td>
                        <td className={`py-2.5 pr-3 text-right font-mono ${cw ? "font-bold text-good" : ""}`}>
                          {fmt(cv)}
                        </td>
                        <td className={`py-2.5 pr-3 text-right font-mono ${qw ? "font-bold text-good" : ""}`}>
                          {fmt(qv)}
                        </td>
                        <td className="py-2.5 text-right">
                          {cw ? "Classical" : qw ? "QAOA" : "Tie"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-label="Backtest" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              Backtest: what {money(amount)} would have done
            </h2>
            <p className="mb-3 max-w-[720px] text-[14.5px] text-muted">
              Both mixes held at fixed weights over the real price history
              ({range}), rebalanced daily, before fees and taxes. This is
              history, not a prediction — the optimizers saw this same data,
              so treat it as an illustration, not proof either method works.
            </p>
            <div className="rounded-2xl border border-line bg-card p-5">
              <EquityCurve
                classicalW={cur.classicalW}
                qaoaW={cur.qaoaW}
                tickers={data.tickers}
                amount={amount}
              />
            </div>
          </section>

          <details className="group mt-7">
            <summary className="cursor-pointer list-none rounded-2xl border border-line bg-card px-5 py-4 text-[16.5px] font-bold hover:border-accent">
              See the details
              <span className="float-right text-xl text-muted group-open:hidden">+</span>
              <span className="float-right hidden text-xl text-muted group-open:inline">–</span>
            </summary>

            <section aria-label="Efficient frontier" className="mt-7">
              <h2 className="mb-2.5 text-xl font-bold tracking-tight">
                The full picture: return vs risk
              </h2>
              <div className="rounded-2xl border border-line bg-card p-5">
                <p className="mb-3 text-[14.5px] text-muted">
                  Each dot is a possible mix of your picked investments. The
                  purple line shows the best return you can get at each level
                  of risk. The classic optimum sits on the line; the quantum
                  portfolio is plotted where it lands.
                </p>
                <FrontierChart
                  classical={data.classical}
                  minVarM={data.classical.minVarM}
                  maxSharpeM={data.classical.maxSharpeM}
                  maxReturnM={data.classical.maxReturnM}
                  curClassicalM={cur.classicalM}
                  curQaoaM={cur.qaoaM}
                />
              </div>
            </section>

            <section aria-label="Historical data" className="mt-7">
              <h2 className="mb-2.5 text-xl font-bold tracking-tight">
                The numbers behind it
              </h2>
              <div className="rounded-2xl border border-line bg-card p-5">
                <h3 className="mb-2 text-[13px] font-bold uppercase tracking-wide text-muted">
                  How each investment has done{" "}
                  <span className="text-faint">
                    ({range}, {DATA.trading_days} trading days)
                  </span>
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-[14.5px]">
                    <thead>
                      <tr className="text-left text-[12.5px] uppercase tracking-wide text-muted">
                        <th className="pb-2.5 pr-3">Asset</th>
                        <th className="pb-2.5 pr-3 text-right">Ann. return</th>
                        <th className="pb-2.5 pr-3 text-right">Ann. volatility</th>
                        <th className="pb-2.5 pr-3 text-right">Max drawdown</th>
                        <th className="pb-2.5 text-right">Total return</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.tickers.map((t, i) => {
                        const st = DATA.stats[t];
                        return (
                          <tr key={t} className="border-t border-line">
                            <td className="py-2.5 pr-3">
                              <span
                                className="mr-1.5 inline-block h-[9px] w-[9px] rounded-full"
                                style={{ background: ASSET_COLOR[t] }}
                              />
                              {t} <span className="text-muted">· {DATA.labels[t]}</span>
                            </td>
                            <td className={`py-2.5 pr-3 text-right font-mono ${st.ann_return >= 0 ? "text-good" : "text-bad"}`}>
                              {pct(st.ann_return)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono">{pct(st.ann_vol)}</td>
                            <td className="py-2.5 pr-3 text-right font-mono text-bad">{pct(st.max_drawdown)}</td>
                            <td className={`py-2.5 text-right font-mono ${st.total_return >= 0 ? "text-good" : "text-bad"}`}>
                              {pct(st.total_return)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <h3 className="mb-2 mt-5 text-[13px] font-bold uppercase tracking-wide text-muted">
                  How they move together
                </h3>
                <p className="mb-2.5 text-[13px] text-muted">
                  1 means they move in the same direction, −1 means opposite,
                  0 means unrelated. Treasury bonds barely move with stocks,
                  which is why they steady a portfolio.
                </p>
                <div className="overflow-x-auto">
                  <div
                    className="inline-grid gap-[3px] text-[12.5px]"
                    style={{ gridTemplateColumns: `repeat(${data.tickers.length + 1}, auto)` }}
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
                              ? `rgba(0,200,5,${(0.06 + 0.5 * v).toFixed(2)})`
                              : `rgba(255,80,0,${(0.06 + 0.5 * -v).toFixed(2)})`;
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
                  Annualized from daily returns (×252 trading days). Worst drop
                  is the largest fall from a peak over the period.
                </p>
              </div>
            </section>

            <section aria-label="What the quantum run sampled" className="mt-7">
              <h2 className="mb-2.5 text-xl font-bold tracking-tight">
                What the quantum run sampled
              </h2>
              <div className="rounded-2xl border border-line bg-card p-5">
                <p className="text-[13.5px] text-muted">
                  The quantum run doesn&apos;t give one clear answer — it gives
                  a spread of likely mixes. We take the best-scoring mix among
                  the most likely ones.
                </p>
                <p className="mt-2 text-sm">
                  Most likely single mix:{" "}
                  <b>
                    {data.tickers
                      .filter((_, i) => cur.qaoaSel.modeBits[i])
                      .map((t) => ASSET_NAME[t])
                      .join(", ") || "none"}
                  </b>{" "}
                  at {(cur.qaoaSel.modeProb * 100).toFixed(1)}%.
                </p>
                <ul className="mt-2 list-none text-[13px] text-muted">
                  {cur.qaoaSel.topStates.map((s, idx) => (
                    <li key={idx} className="py-[3px]">
                      <span className="font-mono text-white">
                        {(s.prob * 100).toFixed(1)}%
                      </span>{" "}
                      —{" "}
                      {data.tickers
                        .filter((_, i) => s.bits[i])
                        .map((t) => ASSET_NAME[t])
                        .join(", ") || "none"}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section aria-label="Methodology" className="mt-7">
              <h2 className="mb-2.5 text-xl font-bold tracking-tight">How it works</h2>
              <div className="rounded-2xl border border-line bg-card p-5 text-muted">
                <h3 className="text-[13px] font-bold uppercase tracking-wide">
                  The classic method
                </h3>
                <p className="mt-1.5">
                  We look at how each investment has moved day to day, then
                  search every possible mix to find the best one for your risk
                  level. At Medium risk it picks the mix with the best return
                  for the risk (max Sharpe). At Low risk it picks the steadiest
                  mix (min variance). At High risk it picks the highest
                  expected return.
                </p>
                <h3 className="mt-4 text-[13px] font-bold uppercase tracking-wide">
                  The quantum method
                </h3>
                <p className="mt-1.5">
                  One qubit per investment. The problem is turned into a
                  quantum puzzle (a QUBO) that rewards return and penalizes
                  risk:
                </p>
                <p className="mt-1.5">
                  <code className="rounded border border-line bg-card2 px-1.5 py-0.5 text-[12.5px] text-white">
                    f(x) = (1/k)·Σ μᵢxᵢ − λ·(1/k²)·Σ Σᵢⱼxᵢxⱼ − P·(Σxᵢ − k)²
                  </code>
                </p>
                <p className="mt-1.5">
                  where xᵢ ∈ {"{0,1}"} is include/exclude, λ is the risk
                  penalty (2.0 / 1.0 / 0.5 for Low / Medium / High), k is the
                  target number of investments (4 / 3 / 2), and P = 0.2. QAOA
                  runs p = 3 layers on a statevector simulator; the angles are
                  tuned by grid search + Nelder-Mead. The circuit outputs a
                  spread of likely mixes — no single mix dominates (the winning
                  mix typically holds only ~10–20% probability). As on real
                  hardware, we take the best-scoring mix among the most likely
                  ones. The chosen mix is then <b className="text-white">equal-weighted</b> —
                  the quantum method picks <i>which</i> investments, not how
                  much of each.
                </p>
                <h3 className="mt-4 text-[13px] font-bold uppercase tracking-wide">
                  Why the classic method wins here
                </h3>
                <p className="mt-1.5">
                  The classic method searches every mix (a continuous range of
                  weights). The quantum method only picks which investments to
                  include and splits evenly — a much smaller search. With five
                  investments the classic problem solves in milliseconds, so
                  there is no room for a quantum speedup to show up. The
                  interesting question is whether the quantum approach scales
                  to bigger, messier problems — that is what this comparison
                  is for.
                </p>
              </div>
            </section>
          </details>
        </>
      )}
    </div>
  );
}

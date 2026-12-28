"use client";

import Link from "next/link";
import { useState } from "react";
import { useQfa } from "@/lib/useQfa";
import { ASSET_COLOR, ASSET_NAME, DATA, fmtDate, money, pct } from "@/lib/data";
import {
  BOT,
  STRATEGY_NAME,
  marketRegime,
  mesContracts,
  regimeRiskUsd,
} from "@/lib/bot";
import { LoadingCard } from "@/components/qfa-ui";

/** Unified paper-only dashboard: bot signals + optimizer allocation +
 *  regime sizing + risk limits. Research tool — no live orders, no
 *  financial advice, no proven edge (forward n is shown honestly). */
export default function Dashboard() {
  const { data, error } = useQfa();
  const [stopPts, setStopPts] = useState(10);
  const regime = marketRegime();
  const riskUsd = regimeRiskUsd(regime.label);
  const contracts = mesContracts(stopPts, riskUsd);
  const cur = data?.byRisk.medium;
  const tickers = data?.tickers ?? DATA.tickers;
  const paperAmount = 10000;

  const card = "rounded-2xl border border-line bg-card p-5";
  const h2 = "text-[17px] font-extrabold tracking-tight";
  const sub = "mt-1 text-[13px] leading-snug text-muted";

  return (
    <main className="mx-auto max-w-[960px] px-4 pb-28 pt-6">
      <p className="text-[13px] font-bold text-muted">Paper portfolio</p>
      <h1 className="text-[44px] font-extrabold leading-none tracking-tight">
        {money(paperAmount)}
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        Bot + optimizer, paper only. The bot decides when, the optimizer
        decides how much. No live orders, no advice, no proven edge yet —
        bot forward trades so far:{" "}
        <b className="text-white">
          {BOT.strategies.reduce((a, s) => a + s.n, 0)}
        </b>
        .
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-[12.5px] font-bold">
        <span className="rounded-full border border-line bg-card2 px-3 py-1">
          PAPER ONLY
        </span>
        <span className="rounded-full border border-line bg-card2 px-3 py-1">
          Bot data: {BOT.data_source}
        </span>
        <span className="rounded-full border border-line bg-card2 px-3 py-1">
          Market data through {fmtDate(DATA.end_date)}
        </span>
      </div>

      {/* Bot forward test */}
      <section className={`${card} mt-6`}>
        <h2 className={h2}>Trading bot — forward paper test</h2>
        <p className={sub}>
          MES futures, ORB15 + NNFX stack. Updated {BOT.updated_ct}. A
          strategy needs +0.15R over 200+ trades before any eval money is
          even discussed; at n=100 with expectancy ≤ 0 it gets killed.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {BOT.strategies.map((s) => (
            <div key={s.strategy} className="rounded-2xl border border-line bg-card2 p-4">
              <div className="text-[15px] font-extrabold">
                {STRATEGY_NAME[s.strategy] ?? s.strategy}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[22px] font-extrabold">{s.n}</div>
                  <div className="text-[11px] font-bold text-muted">TRADES</div>
                </div>
                <div>
                  <div className="text-[22px] font-extrabold">
                    {s.expectancy_r == null ? "—" : `${s.expectancy_r}R`}
                  </div>
                  <div className="text-[11px] font-bold text-muted">EXPECTANCY</div>
                </div>
                <div>
                  <div className="text-[22px] font-extrabold">{s.total_r}R</div>
                  <div className="text-[11px] font-bold text-muted">TOTAL</div>
                </div>
              </div>
              <p className="mt-2 text-[12.5px] text-muted">
                {s.n === 0
                  ? "No trades yet — no edge proven or disproven."
                  : `Gate: ${s.topstep_gate}${s.topstep_gate_met ? " (met)" : ""}`}
              </p>
            </div>
          ))}
        </div>
        {BOT.last_close && (
          <p className="mt-3 text-[13px] text-muted">
            Last close {BOT.last_close.date}:{" "}
            {BOT.last_close.added
              .map((a) =>
                a.kind === "skipped"
                  ? `${a.tag} ${a.side ?? ""} skipped (${(a.skip_reason ?? "").replaceAll("_", " ")})`
                  : `${a.tag ?? ""} ${a.note ?? `${a.trades ?? 0} trades`}`,
              )
              .join(" · ")}
          </p>
        )}
      </section>

      {/* Regime + sizing */}
      <section className={`${card} mt-4`}>
        <h2 className={h2}>Market regime → position size</h2>
        <p className={sub}>
          From SPY daily closes through {fmtDate(regime.asOf)}. Descriptive,
          not a prediction: volatile markets trade smaller.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Regime", regime.label],
            ["Volatility (10d)", pct(regime.vol10, 1)],
            ["Volatility (60d)", pct(regime.vol60, 1)],
            ["SPY 60d trend", pct(regime.trend60, 1)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-line bg-card2 p-3 text-center">
              <div className="text-[19px] font-extrabold">{v}</div>
              <div className="text-[11px] font-bold text-muted">{k.toUpperCase()}</div>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <label className="text-[13px] font-bold" htmlFor="stop">
            If the bot signals with a {stopPts}-point stop:{" "}
            {contracts === 0
              ? "skip — stop too wide for the risk limit"
              : `${contracts} MES contract${contracts > 1 ? "s" : ""} (risk $${riskUsd})`}
          </label>
          <input
            id="stop"
            type="range"
            min={2}
            max={30}
            value={stopPts}
            onChange={(e) => setStopPts(+e.target.value)}
            className="mt-2 w-full"
          />
          <p className="text-[12.5px] text-muted">
            Rule: contracts = floor(risk ÷ (stop × $5/pt)); skip stops over{" "}
            {BOT.risk_limits.skip_stop_over_points} points. Max{" "}
            {BOT.risk_limits.max_trades_per_day} trades/day, daily cap{" "}
            {BOT.risk_limits.daily_loss_cap_r}R.
          </p>
        </div>
      </section>

      {/* Optimizer allocation */}
      <section className={`${card} mt-4`}>
        <h2 className={h2}>Paper portfolio — {money(paperAmount)} allocation</h2>
        <p className={sub}>
          Medium risk. Classical max-Sharpe vs simulated QAOA subset
          (equal-weighted). Historical fit, not a recommendation.{" "}
          <Link href="/optimizer" className="font-bold text-good">
            Open the optimizer →
          </Link>
        </p>
        {error ? (
          <p className="mt-3 text-[14px] text-muted">Optimizer failed to load.</p>
        ) : !cur ? (
          <div className="mt-4">
            <LoadingCard />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {(
              [
                ["Classical (max-Sharpe)", cur.classicalW, cur.classicalM],
                ["Quantum-style (simulated QAOA)", cur.qaoaW, cur.qaoaM],
              ] as const
            ).map(([label, w, m]) => (
              <div key={label} className="rounded-2xl border border-line bg-card2 p-4">
                <div className="text-[15px] font-extrabold">{label}</div>
                <div className="mt-1 text-[12.5px] text-muted">
                  Hist. return {pct(m.ret, 1)} · vol {pct(m.vol, 1)} · Sharpe{" "}
                  {m.sharpe.toFixed(2)}
                </div>
                <div className="mt-3 space-y-2">
                  {tickers.map((t, i) =>
                    w[i] > 0.005 ? (
                      <div key={t}>
                        <div className="flex justify-between text-[13px] font-semibold">
                          <span>
                            {t} · {ASSET_NAME[t] ?? t}
                          </span>
                          <span>
                            {pct(w[i], 1)} · {money(paperAmount * w[i])}
                          </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-md bg-card">
                          <div
                            className="h-full rounded-md"
                            style={{
                              width: `${Math.min(100, w[i] * 100)}%`,
                              background: ASSET_COLOR[t] ?? "#00C805",
                            }}
                          />
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Technical depth, underneath the plain-English layer */}
      <section className={`${card} mt-4`}>
        <details>
          <summary className="cursor-pointer text-[15px] font-extrabold">
            Technical details
          </summary>
          <ul className="mt-3 space-y-1.5 text-[13px] leading-snug text-muted">
            <li>
              Sharpe = return per unit of risk. Volatility = how much value
              swings. Max drawdown = worst peak-to-trough drop. All
              historical, {fmtDate(DATA.start_date)} → {fmtDate(DATA.end_date)}.
            </li>
            <li>
              Classical = Markowitz mean-variance over all weights.
              Quantum-style = simulated QAOA on a QUBO asset-selection
              problem, equal-weighted subset. Simulator only; no quantum
              advantage claimed.
            </li>
            <li>
              Regime = SPY realized volatility (10d vs 60d) + 60d trend.
              Sizing: contracts = floor(risk ÷ (stop × $5/pt)), skip stop
              &gt; {BOT.risk_limits.skip_stop_over_points} pts, max{" "}
              {BOT.risk_limits.max_trades_per_day}/day, cap{" "}
              {BOT.risk_limits.daily_loss_cap_r}R.
            </li>
            <li>
              Gates: kill at n=100 if expectancy ≤ 0; eval only at +0.15R
              over 200+ forward trades, both halves positive.
            </li>
          </ul>
        </details>
      </section>

      {/* Connections / software path */}
      <section className={`${card} mt-4`}>
        <h2 className={h2}>Connections</h2>
        <ul className="mt-2 space-y-1.5 text-[13.5px] text-muted">
          <li>
            Market data: Yahoo daily (free) now · Databento intraday later —
            key goes in the backend environment, never in chat or code.
          </li>
          <li>
            Paper execution: Alpaca paper (not yet wired into this view; bot
            journal is the source of truth today).
          </li>
          <li>
            Quantum: QAOA simulated in-browser; real hardware optional later,
            no advantage claimed.
          </li>
          <li>
            API keys present:{" "}
            {Object.entries(BOT.api_env_names)
              .map(([k, v]) => `${k.replace("_API_KEY", "")} ${v}`)
              .join(" · ")}
          </li>
        </ul>
      </section>
    </main>
  );
}

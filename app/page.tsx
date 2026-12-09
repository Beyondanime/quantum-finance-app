"use client";

import Link from "next/link";
import { useQfa } from "@/lib/useQfa";
import { DATA, fmtDate } from "@/lib/data";
import { DataBadge, LoadingCard, pct } from "@/components/qfa-ui";
import EquityCurve from "@/components/EquityCurve";

const TOOLS = [
  {
    href: "/optimizer",
    title: "Optimizer",
    body: "The $10,000 example portfolio, optimized two ways — the classic way and the quantum way — side by side, with the honest verdict first.",
  },
  {
    href: "/stocks",
    title: "Stocks",
    body: "How each of the five investments has done — Apple, Microsoft, Nvidia, S&P 500, Treasury bonds — with price charts and how they move together.",
  },
  {
    href: "/risk",
    title: "Risk",
    body: "What the example portfolio can lose: how much it swings, the worst drop, and how concentrated it is — in plain language.",
  },
  {
    href: "/scenarios",
    title: "Scenarios",
    body: "What-if sliders: what happens to the example portfolio if the market falls 10%, or one stock drops 20%? Hypothetical — not a prediction.",
  },
  {
    href: "/quantum",
    title: "Quantum",
    body: "What QAOA actually is, how 5 qubits pick a portfolio, and why the classic method still wins at five assets.",
  },
];

export default function Home() {
  const { data, error } = useQfa();
  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;

  const med = data?.byRisk.medium;
  const classicalWins =
    med && med.classicalM.sharpe > med.qaoaM.sharpe + 1e-9;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[32px] font-extrabold leading-tight tracking-tight">
          Quantum <span className="text-accentdim">Finance</span> Analytics
        </h1>
        <p className="mt-2 max-w-[680px] text-[16.5px] text-muted">
          A $10,000 example portfolio, optimized two ways — the classic way
          and a quantum way — on real market data. A research comparison, not
          a way to pick winning stocks.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      <section aria-label="Verdict" className="mt-7">
        {error ? (
          <div className="rounded-2xl border border-line bg-card p-6 text-bad">
            Could not compute the comparison: {error}
          </div>
        ) : !med ? (
          <LoadingCard label="Computing the classical vs quantum comparison from real market data…" />
        ) : (
          <div className="rounded-2xl border border-[#2b2154] bg-[#141126] p-6">
            <div className="text-[27px] font-extrabold leading-snug tracking-tight">
              {classicalWins
                ? "Classical wins on risk-adjusted return."
                : "QAOA has the higher Sharpe at this risk setting."}
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              At Medium risk, the classic method earns{" "}
              <b className="text-[#c9bfff]">{med.classicalM.sharpe.toFixed(2)}</b>{" "}
              return-for-risk (Sharpe) vs{" "}
              <b className="text-[#c9bfff]">{med.qaoaM.sharpe.toFixed(2)}</b>{" "}
              for QAOA. QAOA&apos;s portfolio is less volatile (
              {pct(med.qaoaM.vol)} vs {pct(med.classicalM.vol)}) with a smaller
              worst drop ({pct(med.qaoaM.maxDD)} vs {pct(med.classicalM.maxDD)}
              ), but it earns less for the risk it takes. Best Sharpe available
              (classical max-Sharpe):{" "}
              <b className="text-[#c9bfff]">
                {data.classical.maxSharpeM.sharpe.toFixed(2)}
              </b>
              . QAOA&apos;s best across all risk levels:{" "}
              <b className="text-[#c9bfff]">{data.qaoaBest.toFixed(2)}</b>.
              Classical searches every weight combination; QAOA only picks
              which assets to include and equal-weights them. At five assets,
              classical wins or ties — this is a research comparison, not an
              edge.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/optimizer"
                className="rounded-lg bg-accent px-4 py-2.5 text-[15px] font-bold text-white"
              >
                See the full comparison
              </Link>
              <Link
                href="/signup"
                className="rounded-lg border border-line bg-card2 px-4 py-2.5 text-[15px] font-bold text-white"
              >
                Create a free account
              </Link>
            </div>
          </div>
        )}
      </section>

      <section aria-label="How the money moved" className="mt-8">
        <h2 className="mb-3 text-xl font-bold tracking-tight">
          How the $10,000 moved
        </h2>
        {!med ? (
          <LoadingCard label="Computing the equity curve from real market data…" />
        ) : (
          <div className="rounded-[14px] border border-line bg-card p-5">
            <EquityCurve
              classicalW={med.classicalW}
              qaoaW={med.qaoaW}
              tickers={data?.tickers ?? DATA.tickers}
            />
          </div>
        )}
      </section>

      <section aria-label="Tools" className="mt-8">
        <h2 className="mb-3 text-xl font-bold tracking-tight">What you can do here</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="block rounded-[14px] border border-line bg-card p-5 hover:border-accent"
            >
              <div className="text-[17px] font-bold">{t.title}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{t.body}</p>
              <span className="mt-3 inline-block text-sm font-bold text-accentdim">
                Open →
              </span>
            </Link>
          ))}
          <div className="rounded-[14px] border border-line bg-card p-5">
            <div className="text-[17px] font-bold">Free account</div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Sign up to save your settings and invite friends with your own
              invite link. No paywall, no subscription — the tools work without
              an account too.
            </p>
            <Link
              href="/signup"
              className="mt-3 inline-block text-sm font-bold text-accentdim"
            >
              Sign up →
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="How it works" className="mt-8">
        <h2 className="mb-3 text-xl font-bold tracking-tight">How it works, in short</h2>
        <div className="rounded-[14px] border border-line bg-card p-5 text-[15px] leading-relaxed text-muted">
          <p>
            <b className="text-white">The classic method</b> looks at how each
            investment has moved day to day, then searches every possible mix
            to find the best one for your risk level.
          </p>
          <p className="mt-3">
            <b className="text-white">The quantum method (QAOA)</b> uses one
            qubit per investment. The problem becomes a quantum puzzle that
            rewards return and penalizes risk; a simulator runs it at p = 3
            layers. It picks <i>which</i> investments to include, then splits
            evenly — it never sets the weights.
          </p>
          <p className="mt-3">
            Both portfolios are scored with the identical metric function, so
            the comparison is apples-to-apples. The quantum run is a software
            simulator, not real quantum hardware.
          </p>
        </div>
      </section>
    </div>
  );
}

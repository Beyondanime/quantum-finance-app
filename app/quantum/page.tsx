"use client";

import Link from "next/link";
import { useQfa } from "@/lib/useQfa";
import { ASSET_NAME, DATA, fmtDate } from "@/lib/data";
import { DataBadge, LoadingCard, MetricsRow, pct } from "@/components/qfa-ui";

export default function QuantumPage() {
  const { data, error } = useQfa();
  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;
  const med = data?.byRisk.medium;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
          Quantum — what QAOA actually does
        </h1>
        <p className="mt-2 max-w-[680px] text-muted">
          No hype, no mystery: what the quantum method is, how it runs here,
          and what it found on real market data.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      <section aria-label="Explainer" className="mt-6 space-y-4">
        <div className="rounded-[14px] border border-line bg-card p-5 text-[15px] leading-relaxed text-muted">
          <h2 className="text-[17px] font-bold text-white">One qubit per investment</h2>
          <p className="mt-2">
            There are five investments, so the run uses five qubits — one per
            asset. Each qubit ends up saying “in” or “out” for its investment.
            The quantum method picks <b className="text-white">which</b>{" "}
            investments to include. It never decides <i>how much</i> of each —
            the chosen ones are split evenly.
          </p>
        </div>
        <div className="rounded-[14px] border border-line bg-card p-5 text-[15px] leading-relaxed text-muted">
          <h2 className="text-[17px] font-bold text-white">The puzzle (a QUBO)</h2>
          <p className="mt-2">
            The problem is written as a puzzle that rewards return and
            penalizes risk:
          </p>
          <p className="mt-2">
            <code className="rounded border border-line bg-card2 px-1.5 py-0.5 text-[13px] text-white">
              f(x) = (1/k)·Σ μᵢxᵢ − λ·(1/k²)·Σ Σᵢⱼxᵢxⱼ − P·(Σxᵢ − k)²
            </code>
          </p>
          <p className="mt-2">
            xᵢ is 1 if the investment is in, 0 if it&apos;s out. λ is the risk
            penalty (2.0 / 1.0 / 0.5 for Low / Medium / High risk), k is how
            many investments to pick (4 / 3 / 2), and P = 0.2 penalizes picking
            the wrong count.
          </p>
        </div>
        <div className="rounded-[14px] border border-line bg-card p-5 text-[15px] leading-relaxed text-muted">
          <h2 className="text-[17px] font-bold text-white">QAOA, p = 3, on a simulator</h2>
          <p className="mt-2">
            QAOA (the Quantum Approximate Optimization Algorithm) runs the
            puzzle as a quantum circuit with 3 layers. The angles are tuned by
            grid search + Nelder-Mead. This runs on a{" "}
            <b className="text-white">software simulator in your browser</b> —
            not real quantum hardware. A real quantum computer would run the
            same circuit; the simulator just pretends to be one, exactly.
          </p>
          <p className="mt-2">
            The circuit doesn&apos;t give one answer — it gives a spread of
            likely mixes. No single mix dominates: the winning mix typically
            holds only ~10–20% probability, because the energy gaps between
            mixes are small. As on real hardware, we take the best-scoring mix
            among the most likely ones, and we report its probability honestly.
          </p>
        </div>
        <div className="rounded-[14px] border border-line bg-card p-5 text-[15px] leading-relaxed text-muted">
          <h2 className="text-[17px] font-bold text-white">Why the classic method wins here</h2>
          <p className="mt-2">
            The classic method searches every mix — a continuous range of
            weights. The quantum method only picks which investments to include
            and splits evenly, a much smaller search. With five investments the
            classic problem solves in milliseconds, so there is no room for a
            quantum speedup to show up. The interesting question is whether the
            quantum approach scales to bigger, messier problems — that is what
            this comparison is for.
          </p>
        </div>
      </section>

      <section aria-label="QAOA result" className="mt-7">
        <h2 className="mb-2.5 text-xl font-bold tracking-tight">
          What QAOA found (Medium risk)
        </h2>
        {error ? (
          <div className="rounded-2xl border border-line bg-card p-6 text-bad">
            Could not run QAOA: {error}
          </div>
        ) : !data || !med ? (
          <LoadingCard label="Running the 5-qubit QAOA simulator…" />
        ) : (
          <div className="rounded-[14px] border border-[#3a2f7a] bg-card p-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-[#2b2154] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-accentdim">
                Quantum method
              </span>
              <span className="text-[13px] text-faint">
                QAOA · p={med.qaoaSel.layers}, 5 qubits · simulator
              </span>
            </div>
            <p className="mb-4 mt-3 text-[14.5px] leading-relaxed text-muted">
              Quantum picked:{" "}
              <b className="text-white">
                {data.tickers
                  .filter((_, i) => med.qaoaSel.bits[i])
                  .map((t) => ASSET_NAME[t])
                  .join(", ")}
              </b>
              , split evenly —{" "}
              {(100 / med.qaoaSel.bits.filter(Boolean).length).toFixed(1)}% each.
              It was{" "}
              <b className="text-white">
                {(med.qaoaSel.prob * 100).toFixed(1)}%
              </b>{" "}
              sure about this mix.
            </p>
            <MetricsRow m={med.qaoaM} />
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[10px] border border-line bg-card2 p-3">
                <div className="text-[12.5px] text-muted">Return for the risk (Sharpe)</div>
                <div className="mt-1 font-mono text-[22px] font-extrabold text-good">
                  {med.qaoaM.sharpe.toFixed(2)}
                </div>
              </div>
              <div className="rounded-[10px] border border-line bg-card2 p-3">
                <div className="text-[12.5px] text-muted">How much it swings (volatility)</div>
                <div className="mt-1 font-mono text-[22px] font-extrabold">
                  {pct(med.qaoaM.vol)}
                </div>
              </div>
              <div className="rounded-[10px] border border-line bg-card2 p-3">
                <div className="text-[12.5px] text-muted">Worst drop</div>
                <div className="mt-1 font-mono text-[22px] font-extrabold text-bad">
                  {pct(med.qaoaM.maxDD)}
                </div>
              </div>
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
              Most likely single mix:{" "}
              <b className="text-white">
                {data.tickers
                  .filter((_, i) => med.qaoaSel.modeBits[i])
                  .map((t) => ASSET_NAME[t])
                  .join(", ") || "none"}
              </b>{" "}
              at {(med.qaoaSel.modeProb * 100).toFixed(1)}%.
            </p>
            <ul className="mt-2 list-none text-[13px] text-muted">
              {med.qaoaSel.topStates.map((s, idx) => (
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
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
              Classical max-Sharpe at the same risk level scores{" "}
              <b className="text-white">{med.classicalM.sharpe.toFixed(2)}</b>{" "}
              vs QAOA&apos;s{" "}
              <b className="text-white">{med.qaoaM.sharpe.toFixed(2)}</b>.
              QAOA&apos;s best Sharpe across all risk levels is{" "}
              <b className="text-white">{data.qaoaBest.toFixed(2)}</b>.
            </p>
            <Link
              href="/optimizer"
              className="mt-4 inline-block text-sm font-bold text-accentdim"
            >
              See the side-by-side comparison →
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

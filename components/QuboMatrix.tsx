"use client";

import { Fragment } from "react";

/**
 * 5×5 heatmap of the QUBO coefficients for Medium risk.
 * Diagonal cells are the linear terms (c[i]); off-diagonal cells are
 * the pair terms (cPair[i][j], mirrored — the matrix is symmetric).
 * Green = positive, red-orange = negative, same scale as the
 * correlation grid on the Stocks page.
 */

interface QuboMatrixProps {
  c: number[];
  cPair: number[][];
  tickers: string[];
}

export default function QuboMatrix({ c, cPair, tickers }: QuboMatrixProps) {
  const value = (i: number, j: number) =>
    i === j ? c[i] : i < j ? cPair[i][j] : cPair[j][i];

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <p className="mb-3 text-[14.5px] text-muted">
        Each number is one coefficient of the puzzle. The diagonal is the
        reward for including that investment on its own; off the diagonal is
        how two investments interact — a negative pair term penalizes holding
        both together.
      </p>
      <div className="overflow-x-auto">
        <div
          className="inline-grid gap-[3px] text-[12.5px]"
          style={{ gridTemplateColumns: "repeat(6, auto)" }}
        >
          <div />
          {tickers.map((t) => (
            <div
              key={t}
              className="min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-bold text-muted"
            >
              {t}
            </div>
          ))}
          {tickers.map((t, i) => (
            <Fragment key={`row-${t}`}>
              <div className="rounded-[5px] px-1 py-[7px] text-center font-bold text-muted">
                {t}
              </div>
              {tickers.map((u, j) => {
                const v = value(i, j);
                const bg =
                  v >= 0
                    ? `rgba(0,200,5,${(0.06 + 0.5 * Math.min(Math.abs(v), 1)).toFixed(2)})`
                    : `rgba(255,80,0,${(0.06 + 0.5 * Math.min(Math.abs(v), 1)).toFixed(2)})`;
                return (
                  <div
                    key={`${t}-${u}`}
                    className={`min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-mono ${
                      i === j ? "font-bold ring-1 ring-inset ring-white/25" : ""
                    }`}
                    style={{ background: bg }}
                    title={
                      i === j
                        ? `Linear term for ${t}`
                        : `Pair term for ${t} + ${u}`
                    }
                  >
                    {v.toFixed(2)}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        The matrix rewards return and penalizes risk and correlation — that is
        the puzzle QAOA solves. Values are scaled so the largest coefficient
        is 1.
      </p>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DATA, fmtDate, money } from "@/lib/data";

/**
 * Home equity curve — how $10,000 would have grown under each
 * portfolio, day by day over the real data window (DATA.trading_days
 * trading days, DATA.start_date → DATA.end_date).
 *
 * Built only from data.json prices + the two portfolios' weights:
 * value[t+1] = value[t] * (1 + sum w_i * daily return_i[t]).
 * No new numbers are invented; the end values must match the
 * portfolios' total returns.
 * Hover/touch scrubs the curve; timeframe pills slice the window.
 */

// "ALL" always covers the whole dataset — never hardcode the day count,
// data.json keeps growing via the live refresh.
const RANGES = [
  { key: "1M", days: 21, label: "1M" },
  { key: "3M", days: 63, label: "3M" },
  { key: "6M", days: 126, label: "6M" },
  { key: "1Y", days: 252, label: "1Y" },
  { key: "ALL", days: DATA.trading_days, label: `ALL ${DATA.trading_days}D` },
] as const;

type RangeKey = (typeof RANGES)[number]["key"];

/** Portfolio value day by day from a weight vector, starting at
 *  `amount`. Exported so Home can show the headline ending value
 *  without duplicating the walk. */
export function equitySeries(
  weights: number[],
  tickers: string[],
  amount: number,
): number[] {
  const n = DATA.dates.length;
  const out: number[] = [amount];
  let val = amount;
  for (let d = 1; d < n; d++) {
    let r = 0;
    for (let i = 0; i < tickers.length; i++) {
      const p = DATA.prices[tickers[i]];
      r += weights[i] * (p[d] / p[d - 1] - 1);
    }
    val *= 1 + r;
    out.push(val);
  }
  return out;
}

function seriesFor(
  weights: number[],
  tickers: string[],
  amount: number,
): number[] {
  return equitySeries(weights, tickers, amount);
}

export default function EquityCurve({
  classicalW,
  qaoaW,
  tickers,
  amount = 10000,
}: {
  classicalW: number[];
  qaoaW: number[];
  tickers: string[];
  amount?: number;
}) {
  const [range, setRange] = useState<RangeKey>("ALL");
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Remount the SVG when the chart scrolls back into view (see below).
  const [paintKey, setPaintKey] = useState(0);
  const wasOffscreenRef = useRef(false);

  // Scroll-blank defence (Bug 2): some browsers drop the SVG paint when
  // the chart scrolls off-screen and don't repaint it on the way back.
  // There is no scroll handler / IntersectionObserver / content-visibility
  // logic anywhere else in the app, so this is a compositing glitch, not
  // a data bug. Two defences: (a) the chart wrapper gets its own
  // compositor layer (translateZ(0)) so the paint isn't discarded while
  // scrolling; (b) when the chart re-enters the viewport after being
  // off-screen, the SVG is remounted (paintKey bump) to force a repaint.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      if (!entry.isIntersecting) {
        wasOffscreenRef.current = true;
      } else if (wasOffscreenRef.current) {
        wasOffscreenRef.current = false;
        setPaintKey((k) => k + 1);
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const { dates, classical, qaoa, spy } = useMemo(() => {
    return {
      dates: DATA.dates,
      classical: seriesFor(classicalW, tickers, amount),
      qaoa: seriesFor(qaoaW, tickers, amount),
      // Benchmark is always 100% SPY, even if SPY isn't in the picked set.
      spy: seriesFor([1], ["SPY"], amount),
    };
  }, [classicalW, qaoaW, tickers, amount]);

  const rangeDays =
    RANGES.find((r) => r.key === range)?.days ?? DATA.trading_days;
  // Slice to the last `rangeDays` trading days (+ the starting point).
  const startIdx = Math.max(0, dates.length - 1 - rangeDays);
  const idxs: number[] = [];
  for (let i = startIdx; i < dates.length; i++) idxs.push(i);

  const W = 720;
  const H = 300;
  const ML = 8;
  const MR = 14;
  const MT = 12;
  const MB = 30;
  const allVals = [
    ...idxs.map((i) => classical[i]),
    ...idxs.map((i) => qaoa[i]),
    ...idxs.map((i) => spy[i]),
  ];
  const vMin = Math.min(...allVals) * 0.98;
  const vMax = Math.max(...allVals) * 1.02;
  const X = (k: number) =>
    ML + (k / Math.max(1, idxs.length - 1)) * (W - ML - MR);
  const Y = (v: number) =>
    MT + (1 - (v - vMin) / (vMax - vMin)) * (H - MT - MB);

  const line = (series: number[]) =>
    idxs.map((i, k) => `${X(k).toFixed(1)},${Y(series[i]).toFixed(1)}`).join(" ");

  const hi = hover == null ? idxs.length - 1 : hover;
  const hiIdx = idxs[hi];
  const cEnd = classical[hiIdx];
  const qEnd = qaoa[hiIdx];
  const sEnd = spy[hiIdx];
  const cStart = classical[idxs[0]];
  const cChg = cEnd - cStart;
  const cChgPct = (cEnd / cStart - 1) * 100;

  function onMove(e: React.MouseEvent | React.TouchEvent) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    // Convert client x back to a viewBox x, then to a point index.
    const vbX = ((clientX - rect.left) / rect.width) * W;
    const idx = Math.round(((vbX - ML) / (W - ML - MR)) * (idxs.length - 1));
    setHover(Math.max(0, Math.min(idxs.length - 1, idx)));
  }

  // No gridlines, Robinhood-style: just the lines and the dates.

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[13px] font-semibold text-muted">
            {range === "ALL"
              ? `Classical portfolio — all ${DATA.trading_days} days`
              : `Classical portfolio — last ${range}`}
            {hover != null ? ` · ${fmtDate(dates[hiIdx])}` : ""}
          </div>
          <div className="mt-1 text-[40px] font-extrabold leading-none tracking-tight tabular-nums">
            {money(cEnd)}
          </div>
          <div
            className={`mt-2 text-[15px] font-bold ${cChg >= 0 ? "text-good" : "text-bad"}`}
          >
            {cChg >= 0 ? "▲ " : "▼ "}
            {money(cChg)} ({cChgPct >= 0 ? "+" : ""}
            {cChgPct.toFixed(2)}% over this window)
          </div>
          <div className="mt-1 text-[13px] text-muted">
            QAOA: <b className="font-mono text-white">{money(qEnd)}</b> · 100%
            S&amp;P 500: <b className="font-mono text-white">{money(sEnd)}</b>
          </div>
        </div>
        <div
          className="inline-flex flex-wrap gap-1"
          role="group"
          aria-label="Timeframe"
        >
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => {
                setRange(r.key);
                setHover(null);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
                range === r.key
                  ? "bg-accent text-black"
                  : "text-good hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Own compositor layer (translateZ(0)) so the browser doesn't drop
          the SVG paint while scrolling — see the observer above. */}
      <div
        ref={containerRef}
        className="mt-4"
        style={{ transform: "translateZ(0)" }}
      >
        <svg
          key={paintKey}
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Equity curve: portfolio value over time"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onTouchMove={onMove}
          onTouchEnd={() => setHover(null)}
          style={{ display: "block", aspectRatio: `${W} / ${H}`, touchAction: "pan-y" }}
        >
          <text
            x={ML}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
          >
            {fmtDate(dates[idxs[0]])}
          </text>
          <text
            x={W - MR}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
            textAnchor="end"
          >
            {fmtDate(dates[idxs[idxs.length - 1]])}
          </text>
          {/* 100% S&P 500 benchmark, dashed — dimmed so it recedes behind
              the two portfolios */}
          <polyline
            points={line(spy)}
            fill="none"
            stroke="#8E8E93"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            opacity={0.45}
          />
          {/* QAOA: light mint green — same green family as Classical
              #00C805, but clearly distinct from it and from the grey S&P line */}
          <polyline
            points={line(qaoa)}
            fill="none"
            stroke="#7CFFB2"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <polyline
            points={line(classical)}
            fill="none"
            stroke="#00C805"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {/* Hover crosshair */}
          <line
            x1={X(hi)}
            y1={MT}
            x2={X(hi)}
            y2={H - MB}
            stroke="#2C2C2E"
            strokeWidth={1}
          />
          <circle
            cx={X(hi)}
            cy={Y(cEnd)}
            r={5}
            fill="#00C805"
            stroke="#000000"
            strokeWidth={1.5}
          />
          <circle
            cx={X(hi)}
            cy={Y(qEnd)}
            r={5}
            fill="#7CFFB2"
            stroke="#000000"
            strokeWidth={1.5}
          />
          <circle
            cx={X(hi)}
            cy={Y(sEnd)}
            r={4}
            fill="#8E8E93"
            stroke="#000000"
            strokeWidth={1.5}
          />
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#00C805]" />
          Classical ({money(classical[dates.length - 1])} at the end)
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#7CFFB2]" />
          QAOA ({money(qaoa[dates.length - 1])} at the end)
        </span>
        <span>
          <span className="mr-1 inline-block h-[10px] w-2.5 rounded-full bg-[#8E8E93]" />
          100% S&amp;P 500 ({money(spy[dates.length - 1])} at the end)
        </span>
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-faint">
        Hover or drag across the chart to scrub through time. Values are the
        real {money(amount)} example, grown day by day from{" "}
        {fmtDate(DATA.start_date)} → {fmtDate(DATA.end_date)} prices. Past
        performance doesn&apos;t predict future results.
      </p>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DATA, fmtDate, money, pct } from "@/lib/data";
import { equitySeries } from "@/components/EquityCurve";

/**
 * Risk-tab charts — both derived from the same DATA.prices + the
 * classical weights, no new math:
 *  - DrawdownCurve: equitySeries → running peak → drawdown % day by day.
 *  - RollingVolatility: daily portfolio returns → 30-day rolling
 *    standard deviation × sqrt(252), annualized.
 * Both charts recompute from props, so they follow the risk pills
 * and the amount input.
 */

const W = 720;
const H = 280;
const ML = 8;
const MR = 14;
const MT = 18;
const MB = 30;

/** Convert a pointer position on an SVG back to a point index. */
function scrubIndex(
  e: React.MouseEvent | React.TouchEvent,
  svg: SVGSVGElement | null,
  count: number,
): number | null {
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  const clientX =
    "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
  const vbX = ((clientX - rect.left) / rect.width) * W;
  const idx = Math.round(((vbX - ML) / (W - ML - MR)) * (count - 1));
  return Math.max(0, Math.min(count - 1, idx));
}

/**
 * Scroll-blank defence, same as EquityCurve: some browsers drop the
 * SVG paint when the chart scrolls off-screen and don't repaint it on
 * the way back. The wrapper gets its own compositor layer, and the
 * SVG remounts when it re-enters the viewport after being off-screen.
 */
function useRepaintOnReenter(ref: React.RefObject<HTMLDivElement | null>) {
  const [paintKey, setPaintKey] = useState(0);
  const wasOffscreenRef = useRef(false);
  useEffect(() => {
    const el = ref.current;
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
  }, [ref]);
  return paintKey;
}

export default function DrawdownCurve({
  weights,
  tickers,
  amount,
}: {
  weights: number[];
  tickers: string[];
  amount: number;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const paintKey = useRepaintOnReenter(containerRef);
  const [hover, setHover] = useState<number | null>(null);

  const { dd, worst, worstIdx } = useMemo(() => {
    const eq = equitySeries(weights, tickers, amount);
    let peak = eq[0];
    let worst = 0;
    let worstIdx = 0;
    const dd = eq.map((v, i) => {
      if (v > peak) peak = v;
      const d = v / peak - 1;
      if (d < worst) {
        worst = d;
        worstIdx = i;
      }
      return d;
    });
    return { dd, worst, worstIdx };
  }, [weights, tickers, amount]);

  const n = dd.length;
  // 0% at the top, deepest drop at the bottom (with a little padding).
  const yMin = worst === 0 ? -0.05 : worst * 1.15;
  const yMax = 0;
  const X = (k: number) => ML + (k / Math.max(1, n - 1)) * (W - ML - MR);
  const Y = (v: number) =>
    MT + (1 - (v - yMin) / (yMax - yMin)) * (H - MT - MB);

  const line = dd
    .map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(" ");
  const area =
    `M ${X(0).toFixed(1)},${Y(0).toFixed(1)} ` +
    dd
      .map((v, k) => `L ${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
      .join(" ") +
    ` L ${X(n - 1).toFixed(1)},${Y(0).toFixed(1)} Z`;

  const hi = hover ?? worstIdx;
  // Worst-point label: sits just above the dot, anchored toward the
  // side with more room so it never runs off the chart.
  const labelAnchor = worstIdx > n * 0.6 ? "end" : "start";
  const labelX = Math.min(Math.max(X(worstIdx), ML + 4), W - MR - 4);

  return (
    <div>
      <div className="text-[13px] font-semibold text-muted">
        {hover != null
          ? `${fmtDate(DATA.dates[hi])} · drawdown ${pct(dd[hi], 1)}`
          : `Deepest fall: ${pct(worst, 1)} on ${fmtDate(DATA.dates[worstIdx])}`}
      </div>
      <div className="mt-1 text-[32px] font-extrabold leading-none tracking-tight tabular-nums text-bad">
        {pct(hover != null ? dd[hi] : worst, 1)}
      </div>
      <div className="mt-1 text-[13px] text-muted">
        {hover != null
          ? `on ${fmtDate(DATA.dates[hi])}`
          : `deepest fall from a peak · ${fmtDate(DATA.dates[worstIdx])}`}
      </div>

      <div
        ref={containerRef}
        className="mt-3"
        style={{ transform: "translateZ(0)" }}
      >
        <svg
          key={paintKey}
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Drawdown curve: how far the portfolio fell from its peak, day by day"
          onMouseMove={(e) => setHover(scrubIndex(e, svgRef.current, n))}
          onMouseLeave={() => setHover(null)}
          onTouchMove={(e) => setHover(scrubIndex(e, svgRef.current, n))}
          onTouchEnd={() => setHover(null)}
          style={{
            display: "block",
            aspectRatio: `${W} / ${H}`,
            touchAction: "pan-y",
          }}
        >
          <text x={ML} y={H - 8} fill="#8E8E93" fontSize={11}>
            {fmtDate(DATA.dates[0])}
          </text>
          <text
            x={W - MR}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
            textAnchor="end"
          >
            {fmtDate(DATA.dates[n - 1])}
          </text>
          <text x={ML} y={MT - 5} fill="#8E8E93" fontSize={11}>
            0%
          </text>
          {/* 0% baseline */}
          <line
            x1={ML}
            y1={Y(0)}
            x2={W - MR}
            y2={Y(0)}
            stroke="#2C2C2E"
            strokeWidth={1}
          />
          {/* Area under the drawdown line, down to the 0% baseline */}
          <path d={area} fill="#FF5000" opacity={0.13} />
          <polyline
            points={line}
            fill="none"
            stroke="#FF5000"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {/* Dashed drop line from the worst point up to the 0% baseline */}
          <line
            x1={X(worstIdx)}
            y1={Y(worst)}
            x2={X(worstIdx)}
            y2={Y(0)}
            stroke="#FF5000"
            strokeWidth={1}
            strokeDasharray="4 3"
            opacity={0.4}
          />
          {/* Worst-drop dot + label */}
          <circle
            cx={X(worstIdx)}
            cy={Y(worst)}
            r={5}
            fill="#FF5000"
            stroke="#000000"
            strokeWidth={1.5}
          />
          <text
            x={labelX}
            y={Y(worst) - 12}
            fill="#FF5000"
            fontSize={12}
            fontWeight={700}
            textAnchor={labelAnchor}
            stroke="#1C1C1E"
            strokeWidth={3}
            style={{ paintOrder: "stroke" }}
          >
            {pct(worst, 1)} · {fmtDate(DATA.dates[worstIdx])}
          </text>
          {/* Hover crosshair */}
          {hover != null && (
            <>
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
                cy={Y(dd[hi])}
                r={5}
                fill="#FF5000"
                stroke="#000000"
                strokeWidth={1.5}
              />
            </>
          )}
        </svg>
      </div>

      <p className="mt-2 text-[12.5px] leading-relaxed text-faint">
        Drawdown is how far the portfolio had fallen from its highest point
        so far. The deepest fall was {pct(worst, 1)} on{" "}
        {fmtDate(DATA.dates[worstIdx])} — a {money(-worst * amount)} fall on{" "}
        {money(amount)}. Hover or drag to scrub through time.
      </p>
    </div>
  );
}

export function RollingVolatility({
  weights,
  tickers,
  currentVol,
}: {
  weights: number[];
  tickers: string[];
  /** The full-window annualized volatility (classicalM.vol) — the
   *  headline number, so it always matches the metric card above. */
  currentVol: number;
}) {
  const WINDOW = 30;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const paintKey = useRepaintOnReenter(containerRef);
  const [hover, setHover] = useState<number | null>(null);

  // 30-day rolling standard deviation of the daily portfolio return,
  // annualized with sqrt(252). series[k] is the window ending on
  // DATA.dates[k + WINDOW].
  const series = useMemo(() => {
    const n = DATA.dates.length;
    const rets: number[] = [];
    for (let d = 1; d < n; d++) {
      let r = 0;
      for (let i = 0; i < tickers.length; i++) {
        const p = DATA.prices[tickers[i]];
        r += weights[i] * (p[d] / p[d - 1] - 1);
      }
      rets.push(r);
    }
    const out: number[] = [];
    for (let d = WINDOW - 1; d < rets.length; d++) {
      const slice = rets.slice(d - WINDOW + 1, d + 1);
      const mean = slice.reduce((a, b) => a + b, 0) / WINDOW;
      const variance =
        slice.reduce((a, b) => a + (b - mean) * (b - mean), 0) /
        (WINDOW - 1);
      out.push(Math.sqrt(variance) * Math.sqrt(252));
    }
    return out;
  }, [weights, tickers]);

  const n = series.length;
  const lastIdx = n - 1;
  const rawMin = Math.min(...series);
  const rawMax = Math.max(...series);
  const pad = (rawMax - rawMin) * 0.15 || 0.01;
  const vMin = Math.max(0, rawMin - pad);
  const vMax = rawMax + pad;
  const X = (k: number) => ML + (k / Math.max(1, n - 1)) * (W - ML - MR);
  const Y = (v: number) =>
    MT + (1 - (v - vMin) / (vMax - vMin)) * (H - MT - MB);

  const line = series
    .map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(" ");
  const area =
    `M ${X(0).toFixed(1)},${Y(series[0]).toFixed(1)} ` +
    series
      .map((v, k) => `L ${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
      .join(" ") +
    ` L ${X(lastIdx).toFixed(1)},${Y(vMin).toFixed(1)} L ${X(0).toFixed(1)},${Y(vMin).toFixed(1)} Z`;

  const hi = hover ?? lastIdx;
  const hiDate = DATA.dates[hi + WINDOW];
  const lastDate = DATA.dates[lastIdx + WINDOW];

  return (
    <div>
      <h3 className="text-[17px] font-bold tracking-tight">
        How jumpy the last month was
      </h3>
      <div className="mt-1 text-[32px] font-extrabold leading-none tracking-tight tabular-nums text-good">
        {pct(currentVol)}
      </div>
      <div className="mt-1 text-[13px] text-muted">
        annualized volatility — the full-window number, same as the metric
        card above
      </div>
      <div className="mt-3 text-[13px] font-semibold text-muted">
        {hover != null
          ? `${fmtDate(hiDate)} · 30-day volatility ${pct(series[hi], 1)}`
          : `Latest 30-day reading: ${pct(series[lastIdx], 1)} on ${fmtDate(lastDate)}`}
      </div>

      <div
        ref={containerRef}
        className="mt-2"
        style={{ transform: "translateZ(0)" }}
      >
        <svg
          key={paintKey}
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="30-day rolling volatility, annualized, day by day"
          onMouseMove={(e) => setHover(scrubIndex(e, svgRef.current, n))}
          onMouseLeave={() => setHover(null)}
          onTouchMove={(e) => setHover(scrubIndex(e, svgRef.current, n))}
          onTouchEnd={() => setHover(null)}
          style={{
            display: "block",
            aspectRatio: `${W} / ${H}`,
            touchAction: "pan-y",
          }}
        >
          <text x={ML} y={H - 8} fill="#8E8E93" fontSize={11}>
            {fmtDate(DATA.dates[WINDOW])}
          </text>
          <text
            x={W - MR}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
            textAnchor="end"
          >
            {fmtDate(lastDate)}
          </text>
          <text x={ML} y={MT - 5} fill="#8E8E93" fontSize={11}>
            {pct(vMax, 0)}
          </text>
          <path d={area} fill="#00C805" opacity={0.08} />
          <polyline
            points={line}
            fill="none"
            stroke="#00C805"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {/* Latest reading dot */}
          <circle
            cx={X(lastIdx)}
            cy={Y(series[lastIdx])}
            r={5}
            fill="#00C805"
            stroke="#000000"
            strokeWidth={1.5}
          />
          {/* Hover crosshair */}
          {hover != null && (
            <>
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
                cy={Y(series[hi])}
                r={5}
                fill="#00C805"
                stroke="#000000"
                strokeWidth={1.5}
              />
            </>
          )}
        </svg>
      </div>

      <p className="mt-2 text-[12.5px] leading-relaxed text-faint">
        The line is the 30-day rolling volatility — how jumpy the previous
        month was, re-measured every day from{" "}
        {fmtDate(DATA.start_date)} → {fmtDate(DATA.end_date)}. It moves
        around; the big number is the annualized volatility over the whole
        window. Hover or drag to scrub through time.
      </p>
    </div>
  );
}

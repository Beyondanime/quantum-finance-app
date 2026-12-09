"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DATA, fmtDate, money } from "@/lib/data";
import { equitySeries } from "@/components/EquityCurve";

/**
 * Scenario equity curve — the classical portfolio's real historical path
 * (green #00C805 line, from equitySeries with the current risk level's
 * weights and amount, over DATA.dates) plus the shock as a dashed
 * segment starting at the curve's final (today's) value and ending at
 * the shocked value, drawn just to the right of the final point.
 *
 * The shocked endpoint is driven by `changePct` — the same percentage
 * move the Result headline shows (hypo.changePct). The shocked value is
 * the curve's final value moved by that percentage, NOT hypo.after
 * directly: hypo.after is relative to the entered amount (the starting
 * capital, e.g. $10,000), while the curve ends at the grown value
 * (e.g. ~$14,681). Pointing the segment at hypo.after would make a
 * −2% shock look like a −33% plunge. The % on the segment always
 * matches the headline's %.
 *
 * No gridlines, Robinhood-style. Same scroll-blank defence as
 * EquityCurve: own compositor layer (translateZ(0)) + remount the SVG
 * when it re-enters the viewport after being off-screen.
 */
export default function ScenarioCurve({
  weights,
  tickers,
  amount,
  changePct,
}: {
  weights: number[];
  tickers: string[];
  amount: number;
  /** Same % move as the Result headline (hypo.changePct). */
  changePct: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Remount the SVG when the chart scrolls back into view (see below).
  const [paintKey, setPaintKey] = useState(0);
  const wasOffscreenRef = useRef(false);

  // Scroll-blank defence (same pattern as EquityCurve): some browsers
  // drop the SVG paint when the chart scrolls off-screen and don't
  // repaint it on the way back. The wrapper gets its own compositor
  // layer (translateZ(0)); when the chart re-enters the viewport after
  // being off-screen, the SVG is remounted (paintKey bump) to force a
  // repaint.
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

  const series = useMemo(
    () => equitySeries(weights, tickers, amount),
    [weights, tickers, amount],
  );
  const currentValue = series[series.length - 1];
  // Today's value, moved by the scenario's percentage — this is the
  // shocked endpoint, and it moves live whenever the sliders, the Fed
  // presets, the risk pills, or the amount change.
  const shockedValue = currentValue * (1 + changePct);
  const hasShock = Math.abs(changePct) > 0.0005;
  const up = shockedValue >= currentValue;

  const W = 720;
  const H = 260;
  const ML = 8;
  const MR = 14;
  const MT = 36;
  const MB = 30;
  // Historical curve occupies the left ~78% of the width; the shock
  // segment lives in the right-hand strip, starting at the curve's end.
  const X_HIST_END = ML + (W - ML - MR) * 0.78;
  const X_SHOCK_END = W - MR - 4;

  const allVals = [...series, shockedValue];
  let vMin = Math.min(...allVals) * 0.98;
  let vMax = Math.max(...allVals) * 1.02;
  if (vMax - vMin <= 0) {
    vMin = currentValue * 0.99;
    vMax = currentValue * 1.01;
  }
  const X = (k: number) =>
    ML + (k / Math.max(1, series.length - 1)) * (X_HIST_END - ML);
  const Y = (v: number) =>
    MT + (1 - (v - vMin) / (vMax - vMin)) * (H - MT - MB);
  const line = series
    .map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(" ");

  const shockColor = up ? "#00C805" : "#FF5000";
  const pctText = `${changePct >= 0 ? "+" : ""}${(changePct * 100).toFixed(2)}%`;

  return (
    <div>
      <div className="text-[13px] font-semibold text-muted">
        How the portfolio got here — and what this shock would do
      </div>

      {/* Own compositor layer (translateZ(0)) so the browser doesn't drop
          the SVG paint while scrolling — see the observer above. */}
      <div
        ref={containerRef}
        className="mt-3"
        style={{ transform: "translateZ(0)" }}
      >
        <svg
          key={paintKey}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label={`Equity curve: historical path ending at ${money(currentValue)}, shocked value ${money(shockedValue)}`}
          style={{ display: "block", aspectRatio: `${W} / ${H}` }}
        >
          <text x={ML} y={H - 8} fill="#8E8E93" fontSize={11}>
            {fmtDate(DATA.dates[0])}
          </text>
          <text
            x={X_HIST_END}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
            textAnchor="middle"
          >
            {fmtDate(DATA.dates[DATA.dates.length - 1])}
          </text>
          <text
            x={X_SHOCK_END}
            y={H - 8}
            fill="#8E8E93"
            fontSize={11}
            textAnchor="end"
          >
            now, after the shock
          </text>

          {/* Historical path */}
          <polyline
            points={line}
            fill="none"
            stroke="#00C805"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <circle
            cx={X_HIST_END}
            cy={Y(currentValue)}
            r={5}
            fill="#00C805"
            stroke="#000000"
            strokeWidth={1.5}
          />

          {/* Shock segment: from today's value to the shocked value */}
          <line
            x1={X_HIST_END}
            y1={Y(currentValue)}
            x2={X_SHOCK_END}
            y2={Y(shockedValue)}
            stroke={shockColor}
            strokeWidth={2.5}
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <circle
            cx={X_SHOCK_END}
            cy={Y(shockedValue)}
            r={5}
            fill={shockColor}
            stroke="#000000"
            strokeWidth={1.5}
          />
          <text
            x={X_SHOCK_END}
            y={Math.max(14, Y(shockedValue) - 12)}
            fill={shockColor}
            fontSize={14}
            fontWeight={700}
            textAnchor="end"
          >
            {money(shockedValue)} ({pctText})
          </text>
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span>
          <span className="mr-1 inline-block h-[3px] w-4 rounded-full bg-[#00C805] align-middle" />
          Historical path ({money(currentValue)} today)
        </span>
        <span>
          <span className="mr-1 inline-block h-[3px] w-4 rounded-full bg-[#8E8E93] align-middle" />
          After this shock ({money(shockedValue)})
        </span>
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        {hasShock ? (
          <>
            The dashed line is hypothetical: it applies this scenario&apos;s
            moves to today&apos;s value ({money(currentValue)}) all at once.
            It&apos;s not a prediction — real markets don&apos;t move like
            this.
          </>
        ) : (
          <>
            No shock applied — move a slider, or pick a Fed case above, to
            see the dashed line move. The shock is hypothetical, applied to
            today&apos;s value all at once — not a prediction.
          </>
        )}
      </p>
    </div>
  );
}

"use client";

import { Fragment, useRef, useState } from "react";
import { useQfa } from "@/lib/useQfa";
import { ASSET_COLOR, ASSET_NAME, DATA, fmtDate } from "@/lib/data";
import { DataBadge, LoadingCard, pct } from "@/components/qfa-ui";

function Sparkline({
  prices,
  color,
  label,
}: {
  prices: number[];
  color: string;
  label: string;
}) {
  const W = 560;
  const H = 120;
  const step = Math.max(1, Math.floor(prices.length / 200));
  const pts: number[] = [];
  for (let i = 0; i < prices.length; i += step) pts.push(prices[i]);
  if (pts[pts.length - 1] !== prices[prices.length - 1])
    pts.push(prices[prices.length - 1]);
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const X = (i: number) => (i / (pts.length - 1)) * W;
  const Y = (v: number) => 8 + (1 - (v - min) / (max - min || 1)) * (H - 16);
  const line = pts.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  const area = `0,${H} ${line} ${W},${H}`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`${label} price chart`}
      className="mt-3"
    >
      <polygon points={area} fill={color} opacity={0.08} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} />
    </svg>
  );
}

/** Bigger price chart with hover/touch scrubbing (same SVG pattern as
 *  Sparkline, crosshair + readout like EquityCurve). Shows the hovered
 *  date, the price on that date, and the % change from the first price. */
function DetailChart({
  prices,
  color,
  label,
}: {
  prices: number[];
  color: string;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 720;
  const H = 260;
  const ML = 8;
  const MR = 8;
  const MT = 12;
  const MB = 28;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const X = (i: number) =>
    ML + (i / (prices.length - 1)) * (W - ML - MR);
  const Y = (v: number) =>
    MT + (1 - (v - min) / (max - min || 1)) * (H - MT - MB);
  const line = prices
    .map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)
    .join(" ");
  const area = `${ML},${H - MB} ${line} ${W - MR},${H - MB}`;

  const hi = hover == null ? prices.length - 1 : hover;
  const price = prices[hi];
  const chgPct = (price / prices[0] - 1) * 100;

  function onMove(e: React.MouseEvent | React.TouchEvent) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const vbX = ((clientX - rect.left) / rect.width) * W;
    const idx = Math.round(
      ((vbX - ML) / (W - ML - MR)) * (prices.length - 1),
    );
    setHover(Math.max(0, Math.min(prices.length - 1, idx)));
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="text-[13px] font-semibold text-muted">
            {hover != null ? fmtDate(DATA.dates[hi]) : fmtDate(DATA.dates[prices.length - 1])}
          </div>
          <div className="mt-1 text-[32px] font-extrabold leading-none tracking-tight tabular-nums">
            ${price.toFixed(2)}
          </div>
          <div
            className={`mt-2 text-[14px] font-bold ${chgPct >= 0 ? "text-good" : "text-bad"}`}
          >
            {chgPct >= 0 ? "▲ " : "▼ "}
            {chgPct >= 0 ? "+" : ""}
            {chgPct.toFixed(2)}% since {fmtDate(DATA.start_date)}
          </div>
        </div>
        <span className="text-[13px] text-faint">
          Hover or drag across the chart to scrub through time
        </span>
      </div>
      <div className="mt-3" style={{ transform: "translateZ(0)" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label={`${label} price chart, hover to see the price on a date`}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onTouchMove={onMove}
          onTouchEnd={() => setHover(null)}
          style={{ display: "block", aspectRatio: `${W} / ${H}`, touchAction: "pan-y" }}
        >
          <text x={ML} y={H - 8} fill="#8E8E93" fontSize={11}>
            {fmtDate(DATA.start_date)}
          </text>
          <text x={W - MR} y={H - 8} fill="#8E8E93" fontSize={11} textAnchor="end">
            {fmtDate(DATA.end_date)}
          </text>
          <polygon points={area} fill={color} opacity={0.08} />
          <polyline
            points={line}
            fill="none"
            stroke={color}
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
            cy={Y(price)}
            r={5}
            fill={color}
            stroke="#000000"
            strokeWidth={1.5}
          />
        </svg>
      </div>
    </div>
  );
}

function corrSentence(a: string, b: string, v: number): string {
  if (a === b)
    return `${ASSET_NAME[a]} always moves with itself — correlation 1.00.`;
  const abs = Math.abs(v);
  const phrase =
    abs < 0.1
      ? "barely move together"
      : v > 0
        ? "tend to move together"
        : "tend to move in opposite directions";
  return `${ASSET_NAME[a]} and ${ASSET_NAME[b]} ${phrase} — correlation ${v.toFixed(2)}.`;
}

export default function StocksPage() {
  const { data, error } = useQfa();
  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;
  const [selected, setSelected] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ i: number; j: number } | null>(
    null,
  );

  const selIdx = selected && data ? data.tickers.indexOf(selected) : -1;

  return (
    <div>
      <header className="pt-4">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">
          Stocks — the five investments
        </h1>
        <p className="mt-2 max-w-[680px] text-muted">
          How each investment in the example portfolio has done, on real
          market data. Nothing here is a recommendation.
        </p>
        <DataBadge range={range} days={DATA.trading_days} />
      </header>

      {error ? (
        <div className="mt-6 rounded-2xl border border-line bg-card p-6 text-bad">
          Could not load the data: {error}
        </div>
      ) : !data ? (
        <div className="mt-6">
          <LoadingCard label="Loading real market data…" />
        </div>
      ) : (
        <>
          <section aria-label="Assets" className="mt-6 grid gap-4 lg:grid-cols-2">
            {data.tickers.map((t) => {
              const st = DATA.stats[t];
              const prices = DATA.prices[t];
              const first = prices[0];
              const last = prices[prices.length - 1];
              const isOpen = selected === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelected(isOpen ? null : t)}
                  aria-expanded={isOpen}
                  aria-controls="asset-detail"
                  className={`block w-full rounded-2xl border bg-card p-5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C805] ${
                    isOpen ? "border-[#00C805]" : "border-line hover:border-[#3A3A3E]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[19px] font-bold">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]"
                        style={{ background: ASSET_COLOR[t] }}
                      />
                      {ASSET_NAME[t]}{" "}
                      <span className="text-sm font-medium text-faint">{t}</span>
                    </span>
                    <span className="text-sm text-muted">{DATA.labels[t]}</span>
                  </div>
                  <Sparkline prices={prices} color={st.total_return >= 0 ? "#00C805" : "#FF5000"} label={t} />
                  <div className="mt-1 flex justify-between text-[12.5px] text-faint">
                    <span>{fmtDate(DATA.start_date)}</span>
                    <span>
                      ${first.toFixed(2)} → ${last.toFixed(2)}
                    </span>
                    <span>{fmtDate(DATA.end_date)}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        ["Return / year", pct(st.ann_return), st.ann_return >= 0],
                        ["How much it swings", pct(st.ann_vol), null],
                        ["Worst drop", pct(st.max_drawdown), false],
                        ["Total return", pct(st.total_return), st.total_return >= 0],
                      ] as [string, string, boolean | null][]
                    ).map(([label, val, good]) => (
                      <div key={label} className="rounded-2xl border border-line bg-card2 p-4">
                        <div className="text-[12px] leading-snug text-muted">{label}</div>
                        <div
                          className={`mt-1 text-[18px] font-extrabold tabular-nums ${
                            good === null ? "" : good ? "text-good" : "text-bad"
                          }`}
                        >
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 text-[13px] font-semibold text-muted">
                    {isOpen ? "▲ Tap to close details" : "▼ Tap for a closer look"}
                  </div>
                </button>
              );
            })}
          </section>

          {selected && selIdx >= 0 && (
            <section
              id="asset-detail"
              aria-label={`${ASSET_NAME[selected]} details`}
              className="mt-4 rounded-2xl border border-[#00C805] bg-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[22px] font-extrabold tracking-tight">
                    <span
                      className="mr-2 inline-block h-3 w-3 rounded-full align-[-1px]"
                      style={{ background: ASSET_COLOR[selected] }}
                    />
                    {ASSET_NAME[selected]}{" "}
                    <span className="text-base font-medium text-faint">{selected}</span>
                  </h2>
                  <p className="mt-1 text-[14px] text-muted">
                    {DATA.labels[selected]} · {range} · {DATA.trading_days} trading days
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label={`Close ${ASSET_NAME[selected]} details`}
                  className="rounded-full border border-line bg-card2 px-3.5 py-1.5 text-[13px] font-bold text-muted hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C805]"
                >
                  Close ✕
                </button>
              </div>

              <div className="mt-5">
                <DetailChart
                  prices={DATA.prices[selected]}
                  color={DATA.stats[selected].total_return >= 0 ? "#00C805" : "#FF5000"}
                  label={selected}
                />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ["Return / year", pct(DATA.stats[selected].ann_return), DATA.stats[selected].ann_return >= 0],
                    ["How much it swings", pct(DATA.stats[selected].ann_vol), null],
                    ["Worst drop", pct(DATA.stats[selected].max_drawdown), false],
                    ["Total return", pct(DATA.stats[selected].total_return), DATA.stats[selected].total_return >= 0],
                  ] as [string, string, boolean | null][]
                ).map(([label, val, good]) => (
                  <div key={label} className="rounded-2xl border border-line bg-card2 p-4">
                    <div className="text-[12px] leading-snug text-muted">{label}</div>
                    <div
                      className={`mt-1 text-[22px] font-extrabold tabular-nums ${
                        good === null ? "" : good ? "text-good" : "text-bad"
                      }`}
                    >
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <h3 className="text-[15px] font-bold">
                  How {ASSET_NAME[selected]} moves with the others
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {data.tickers.map((u, j) => {
                    const v = data.corr[selIdx][j];
                    const bg =
                      v >= 0
                        ? `rgba(0,200,5,${(0.06 + 0.5 * v).toFixed(2)})`
                        : `rgba(255,80,0,${(0.06 + 0.5 * -v).toFixed(2)})`;
                    return (
                      <div
                        key={u}
                        className="min-w-[104px] rounded-xl px-3 py-2.5"
                        style={{ background: bg }}
                      >
                        <div className="text-[12px] font-bold text-muted">
                          {ASSET_NAME[u]} ({u})
                        </div>
                        <div className="font-mono text-[16px] font-bold tabular-nums">
                          {v.toFixed(2)}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2.5 text-[13px] text-muted">
                  1 means they move in the same direction, −1 means opposite,
                  0 means unrelated.
                </p>
              </div>
            </section>
          )}

          <section aria-label="Correlation" className="mt-7">
            <h2 className="mb-2.5 text-xl font-bold tracking-tight">
              How they move together
            </h2>
            <div className="rounded-2xl border border-line bg-card p-5">
              <p className="mb-3 text-[14.5px] text-muted">
                1 means they move in the same direction, −1 means opposite, 0
                means unrelated. Treasury bonds barely move with stocks, which
                is why they steady a portfolio.
              </p>
              <div className="overflow-x-auto">
                <div
                  className="inline-grid gap-[3px] text-[12.5px]"
                  style={{ gridTemplateColumns: "repeat(6, auto)" }}
                >
                  <div />
                  {data.tickers.map((t, j) => (
                    <div
                      key={t}
                      className={`min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-bold ${
                        hoverCell && hoverCell.j === j ? "bg-card2 text-white" : "text-muted"
                      }`}
                    >
                      {t}
                    </div>
                  ))}
                  {data.tickers.map((t, i) => (
                    <Fragment key={`row-${t}`}>
                      <div
                        className={`rounded-[5px] px-1 py-[7px] text-center font-bold ${
                          hoverCell && hoverCell.i === i ? "bg-card2 text-white" : "text-muted"
                        }`}
                      >
                        {t}
                      </div>
                      {data.tickers.map((u, j) => {
                        const v = data.corr[i][j];
                        const inRowOrCol =
                          hoverCell != null &&
                          (hoverCell.i === i || hoverCell.j === j);
                        const isActive =
                          hoverCell != null && hoverCell.i === i && hoverCell.j === j;
                        const bg =
                          v >= 0
                            ? `rgba(0,200,5,${(0.06 + 0.5 * v).toFixed(2)})`
                            : `rgba(255,80,0,${(0.06 + 0.5 * -v).toFixed(2)})`;
                        return (
                          <button
                            key={`${t}-${u}`}
                            type="button"
                            onMouseEnter={() => setHoverCell({ i, j })}
                            onMouseLeave={() => setHoverCell(null)}
                            onFocus={() => setHoverCell({ i, j })}
                            onBlur={() => setHoverCell(null)}
                            aria-label={`${ASSET_NAME[t]} vs ${ASSET_NAME[u]}: correlation ${v.toFixed(2)}`}
                            className="min-w-[56px] rounded-[5px] px-1 py-[7px] text-center font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00C805]"
                            style={{
                              background: bg,
                              outline: isActive
                                ? "2px solid #FFFFFF"
                                : inRowOrCol
                                  ? "1px solid #8E8E93"
                                  : "1px solid transparent",
                              outlineOffset: isActive ? "-2px" : "0",
                            }}
                          >
                            {v.toFixed(2)}
                          </button>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>
              <p
                aria-live="polite"
                className="mt-3 min-h-[20px] text-[14px] font-semibold"
              >
                {hoverCell
                  ? corrSentence(
                      data.tickers[hoverCell.i],
                      data.tickers[hoverCell.j],
                      data.corr[hoverCell.i][hoverCell.j],
                    )
                  : "Hover or tap a cell to see what that pair means."}
              </p>
              <p className="mt-3 text-[13px] text-muted">
                Annualized from daily returns (×252 trading days). Worst drop is
                the largest fall from a peak over the period.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

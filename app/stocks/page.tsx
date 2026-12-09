"use client";

import { Fragment } from "react";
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

export default function StocksPage() {
  const { data, error } = useQfa();
  const range = `${fmtDate(DATA.start_date)} → ${fmtDate(DATA.end_date)}`;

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
            {data.tickers.map((t, i) => {
              const st = DATA.stats[t];
              const prices = DATA.prices[t];
              const first = prices[0];
              const last = prices[prices.length - 1];
              return (
                <div key={t} className="rounded-2xl border border-line bg-card p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-[19px] font-bold">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-[-1px]"
                        style={{ background: ASSET_COLOR[t] }}
                      />
                      {ASSET_NAME[t]}{" "}
                      <span className="text-sm font-medium text-faint">{t}</span>
                    </h2>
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
                </div>
              );
            })}
          </section>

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

"use client";

import { ASSET_COLOR, ASSET_NAME, money } from "@/lib/data";
import type { PortfolioMetrics } from "@/lib/qfa";

export function pct(x: number, d?: number): string {
  return (x * 100).toFixed(d == null ? 2 : d) + "%";
}

export function MetricCard({
  label,
  sub,
  value,
  tone,
}: {
  label: string;
  sub?: string;
  value: string;
  tone?: "pos" | "neg" | "plain";
}) {
  const color =
    tone === "pos"
      ? "text-good"
      : tone === "neg"
        ? "text-bad"
        : "text-white";
  return (
    <div className="rounded-2xl border border-line bg-card2 p-4">
      <div className="text-[12.5px] leading-snug text-muted">
        {label}
        {sub ? <span className="text-[11px] text-faint"> ({sub})</span> : null}
      </div>
      <div className={`mt-1 text-[26px] font-extrabold leading-tight tracking-tight tabular-nums ${color}`}>
        {value}
      </div>
    </div>
  );
}

export function MetricsRow({ m }: { m: PortfolioMetrics }) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2">
      <MetricCard
        label="Expected return"
        sub="per year"
        value={pct(m.ret)}
        tone={m.ret >= 0 ? "pos" : "neg"}
      />
      <MetricCard
        label="Return for the risk"
        sub="Sharpe ratio"
        value={m.sharpe.toFixed(2)}
        tone={m.sharpe >= 0 ? "pos" : "neg"}
      />
      <MetricCard label="Worst drop" sub="max drawdown" value={pct(m.maxDD)} tone="neg" />
    </div>
  );
}

export function AllocationBars({
  w,
  tickers,
  amount,
}: {
  w: number[];
  tickers: string[];
  amount: number;
}) {
  return (
    <div>
      {tickers.map((t, i) => {
        const wi = w[i];
        return (
          <div
            key={t}
            className={`grid grid-cols-[minmax(96px,130px)_1fr_48px_78px] items-center gap-2 py-2 text-[13px] sm:grid-cols-[minmax(110px,150px)_1fr_54px_90px] sm:text-sm ${
              wi === 0 ? "text-faint" : ""
            }`}
          >
            <span className="truncate font-semibold">
              <span
                className="mr-1.5 inline-block h-[9px] w-[9px] rounded-full align-[1px]"
                style={{ background: ASSET_COLOR[t] }}
              />
              {ASSET_NAME[t]}{" "}
              <span className="text-xs font-medium text-faint">{t}</span>
            </span>
            <span className="h-3 overflow-hidden rounded-md bg-card2">
              <span
                className="block h-full rounded-md"
                style={{ width: `${(wi * 100).toFixed(1)}%`, background: ASSET_COLOR[t] }}
              />
            </span>
            <span className="text-right font-mono font-bold">
              {(wi * 100).toFixed(1)}%
            </span>
            <span className="text-right font-mono text-muted">
              {money(wi * amount)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function LoadingCard({ label }: { label?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5 text-muted">
      <div className="h-4 w-40 animate-pulse rounded bg-card2" />
      <p className="mt-3 text-sm">{label ?? "Computing from real market data…"}</p>
    </div>
  );
}

export function DataBadge({ range, days }: { range: string; days: number }) {
  return (
    <span className="mt-3 inline-block rounded-full border border-line bg-card px-2.5 py-1 text-[12.5px] text-muted">
      Data: <b className="font-semibold text-white">{range}</b> · {days} trading
      days · <b className="font-semibold text-white">Yahoo Finance</b> · Treasury
      bonds via <b className="font-semibold text-white">IEF</b> ETF
    </span>
  );
}

import dataJson from "../public/data.json";
import {
  classical,
  computeReturns,
  corrMatrix,
  equalWeight,
  meanCov,
  portfolioMetrics,
  qaoaSelect,
  RISK,
  type ClassicalResult,
  type PortfolioMetrics,
  type QaoaResult,
  type RiskLevel,
} from "./qfa";

export const ASSET_COLOR: Record<string, string> = {
  // Monochrome + one green, Robinhood-style: no competing accent colors.
  AAPL: "#FFFFFF",
  MSFT: "#8E8E93",
  NVDA: "#C7C7CC",
  SPY: "#00C805",
  IEF: "#636366",
};

export const ASSET_NAME: Record<string, string> = {
  AAPL: "Apple",
  MSFT: "Microsoft",
  NVDA: "Nvidia",
  SPY: "S&P 500",
  IEF: "Treasury bonds",
};

export const CLASSICAL_NAME: Record<RiskLevel, string> = {
  low: "Min-Variance",
  medium: "Max-Sharpe",
  high: "Max-Return",
};

export interface MarketData {
  source: string;
  fetched_at: string;
  start_date: string;
  end_date: string;
  trading_days: number;
  tickers: string[];
  labels: Record<string, string>;
  treasury_proxy: string;
  treasury_proxy_note: string;
  dates: string[];
  prices: Record<string, number[]>;
  stats: Record<
    string,
    { ann_return: number; ann_vol: number; max_drawdown: number; total_return: number }
  >;
  correlation: number[][];
}

export const DATA = dataJson as unknown as MarketData;

export interface RiskResult {
  level: RiskLevel;
  classicalW: number[];
  classicalM: PortfolioMetrics;
  qaoaW: number[];
  qaoaM: PortfolioMetrics;
  qaoaSel: QaoaResult;
}

export interface QfaComputed {
  data: MarketData;
  tickers: string[];
  mu: number[];
  cov: number[][];
  corr: number[][];
  classical: ClassicalResult & {
    minVarM: PortfolioMetrics;
    maxSharpeM: PortfolioMetrics;
    maxReturnM: PortfolioMetrics;
  };
  qaoaBest: number; // best QAOA Sharpe across all risk levels
  byRisk: Record<RiskLevel, RiskResult>;
  computeMs: number;
}

let cached: QfaComputed | null = null;

/** Runs the full computation once (classical frontier + QAOA at all 3
 *  risk levels) and caches it. Same math as the verified static site. */
export function computeAll(): QfaComputed {
  if (cached) return cached;
  const t0 =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  const D = DATA;
  const tickers = D.tickers;
  const rets = computeReturns(D.prices, tickers);
  const { mu, cov } = meanCov(rets.perAsset);
  const corr = corrMatrix(rets.perAsset, mu);
  const cls = classical(mu, cov, 60000);
  const withMetrics = {
    ...cls,
    minVarM: portfolioMetrics(cls.minVar.w, mu, cov, rets.byDay),
    maxSharpeM: portfolioMetrics(cls.maxSharpe.w, mu, cov, rets.byDay),
    maxReturnM: portfolioMetrics(cls.maxReturn.w, mu, cov, rets.byDay),
  };
  const byRisk = {} as Record<RiskLevel, RiskResult>;
  let qaoaBest = -Infinity;
  (Object.keys(RISK) as RiskLevel[]).forEach((level) => {
    const cfg = RISK[level];
    const cw =
      cfg.classical === "minVar"
        ? cls.minVar.w
        : cfg.classical === "maxSharpe"
          ? cls.maxSharpe.w
          : cls.maxReturn.w;
    const sel = qaoaSelect(mu, cov, cfg.lam, cfg.k);
    const qw = equalWeight(sel.bits);
    const qm = portfolioMetrics(qw, mu, cov, rets.byDay);
    if (qm.sharpe > qaoaBest) qaoaBest = qm.sharpe;
    byRisk[level] = {
      level,
      classicalW: cw,
      classicalM: portfolioMetrics(cw, mu, cov, rets.byDay),
      qaoaW: qw,
      qaoaM: qm,
      qaoaSel: sel,
    };
  });
  const t1 =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  cached = {
    data: D,
    tickers,
    mu,
    cov,
    corr,
    classical: withMetrics,
    qaoaBest,
    byRisk,
    computeMs: Math.round(t1 - t0),
  };
  return cached;
}

export function fmtDate(iso: string): string {
  const p = iso.split("-");
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${months[+p[1] - 1]} ${+p[2]}, ${p[0]}`;
}

export function pct(x: number, d?: number): string {
  return (x * 100).toFixed(d == null ? 2 : d) + "%";
}

export function money(x: number): string {
  return "$" + Math.round(x).toLocaleString("en-US");
}

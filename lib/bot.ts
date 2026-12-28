import botJson from "../public/bot.json";
import { DATA } from "./data";

/** Paper-only bot snapshot exported by scripts/export_bot_snapshot.py
 *  from the trading bot's forward-test tracker. No keys, no account. */
export interface BotStrategy {
  strategy: string;
  n: number;
  expectancy_r: number | null;
  total_r: number;
  win_rate: number | null;
  kill_at: string;
  killed: boolean;
  topstep_gate: string;
  topstep_gate_met: boolean;
}

export interface BotSnapshot {
  updated_ct: string;
  mode: string;
  live_orders: boolean;
  eval: boolean;
  data_source: string;
  api_env_names: Record<string, string>;
  strategies: BotStrategy[];
  last_close: {
    date: string;
    added: {
      kind?: string;
      tag?: string;
      side?: string;
      skip_reason?: string;
      trades?: number;
      note?: string;
    }[];
  } | null;
  recent_events: {
    kind?: string;
    date?: string;
    tag?: string;
    side?: string;
    skip_reason?: string;
  }[];
  risk_limits: {
    risk_per_trade_usd: number;
    max_trades_per_day: number;
    daily_loss_cap_r: number;
    mes_usd_per_point: number;
    skip_stop_over_points: number;
  };
}

export const BOT = botJson as unknown as BotSnapshot;

export const STRATEGY_NAME: Record<string, string> = {
  mes_orb15: "MES ORB15",
  mes_nnfx15_stack: "MES NNFX 15m stack",
};

/** Contracts for a stop distance, bot rule: floor($100 / stop$),
 *  skip when the stop is over 20 points (1 MES would breach $100). */
export function mesContracts(
  stopPoints: number,
  riskUsd = BOT.risk_limits.risk_per_trade_usd,
  usdPerPoint = BOT.risk_limits.mes_usd_per_point,
): number {
  if (!(stopPoints > 0) || stopPoints > BOT.risk_limits.skip_stop_over_points)
    return 0;
  return Math.floor(riskUsd / (stopPoints * usdPerPoint));
}

export interface Regime {
  label: "Calm" | "Normal" | "Volatile";
  vol10: number; // annualized realized vol, last 10 sessions (SPY)
  vol60: number;
  trend60: number; // SPY return over last 60 sessions
  asOf: string;
}

/** Market regime from SPY closes already in data.json (Yahoo daily).
 *  Descriptive only — it sizes paper risk, it does not predict. */
export function marketRegime(): Regime {
  const spy = DATA.prices["SPY"];
  const rets: number[] = [];
  for (let i = 1; i < spy.length; i++) rets.push(Math.log(spy[i] / spy[i - 1]));
  const annVol = (n: number) => {
    const s = rets.slice(-n);
    const m = s.reduce((a, b) => a + b, 0) / s.length;
    const v = s.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, s.length - 1);
    return Math.sqrt(v * 252);
  };
  const vol10 = annVol(10);
  const vol60 = annVol(60);
  const trend60 = spy[spy.length - 1] / spy[spy.length - 61] - 1;
  const label = vol10 > 0.25 ? "Volatile" : vol10 < 0.12 ? "Calm" : "Normal";
  return { label, vol10, vol60, trend60, asOf: DATA.end_date };
}

/** Paper risk multiplier by regime: volatile markets trade smaller. */
export function regimeRiskUsd(label: Regime["label"]): number {
  const base = BOT.risk_limits.risk_per_trade_usd;
  return label === "Volatile" ? base / 2 : base;
}

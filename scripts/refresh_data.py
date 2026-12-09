"""Refresh QFA data.json with the latest Yahoo Finance daily closes.

Tickers: AAPL, MSFT, NVDA, SPY, IEF (Treasury proxy via IEF ETF).
Source: Yahoo Finance chart API (query1.finance.yahoo.com), the same
feed yfinance wraps. Called directly with a 60s timeout and a browser
User-Agent because yfinance times out behind the VM egress proxy.

Behavior (safe for unattended cron runs):
- Fetches the full range from 2024-12-01 to now, so the whole history
  is covered, then merges with the existing data.json (fresh values win
  on overlap, existing values fill any gaps before the fresh range).
- Recomputes stats + correlation over the merged series.
- Validates before writing: all 5 tickers present, no missing/NaN
  prices, trading-day count does not shrink, end date does not move
  backwards. On any failure it exits non-zero WITHOUT touching
  data.json, so the last good data stays live.
- Writes atomically (temp file + rename).
- Exit 0 + prints "UPDATED ..." when data.json changed, "NO CHANGE"
  when the fresh data is identical, non-zero + "FAILED ..." on error.

Usage: python3 scripts/refresh_data.py   (run from the app repo root)
"""

import json
import os
import sys
import urllib.request
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import numpy as np

# User-facing "fetched on" label uses the owner's timezone (America/Chicago),
# so a post-close run at 5:30pm CT is stamped with that same day, not the
# next day in UTC.
CHICAGO = ZoneInfo("America/Chicago")

HERE = os.path.dirname(os.path.abspath(__file__))
APP_ROOT = os.path.dirname(HERE)
DATA_PATH = os.path.join(APP_ROOT, "public", "data.json")

TICKERS = ["AAPL", "MSFT", "NVDA", "SPY", "IEF"]
LABELS = {
    "AAPL": "Apple",
    "MSFT": "Microsoft",
    "NVDA": "Nvidia",
    "SPY": "S&P 500 ETF",
    "IEF": "Treasury bonds via IEF ETF",
}
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")
# Earliest date to fetch: before the existing history starts (Dec 9, 2024).
PERIOD1 = int(datetime(2024, 12, 1, tzinfo=timezone.utc).timestamp())


def fetch(ticker, period2):
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
           f"?period1={PERIOD1}&period2={period2}&interval=1d&events=div,split")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        payload = json.load(resp)
    result = payload["chart"]["result"][0]
    ts = result["timestamp"]
    adj = result["indicators"]["adjclose"][0]["adjclose"]
    out = {}
    for t, p in zip(ts, adj):
        if p is None:
            continue
        d = datetime.fromtimestamp(t, tz=timezone.utc).strftime("%Y-%m-%d")
        out[d] = float(p)
    return out


def main():
    try:
        with open(DATA_PATH) as f:
            existing = json.load(f)
    except Exception as e:
        print(f"FAILED: cannot read existing data.json: {e}")
        return 1
    old_days = int(existing.get("trading_days", 0))
    old_end = existing.get("end_date", "")

    period2 = int(datetime.now(timezone.utc).timestamp())
    fresh = {}
    try:
        for t in TICKERS:
            fresh[t] = fetch(t, period2)
            print(f"{t}: {len(fresh[t])} days fetched")
    except Exception as e:
        print(f"FAILED: Yahoo fetch error: {e}")
        return 1

    # Merge: existing history + fresh values (fresh wins on overlap).
    merged = {}
    for t in TICKERS:
        series = {}
        old_prices = existing.get("prices", {}).get(t, [])
        old_dates = existing.get("dates", [])
        for d, p in zip(old_dates, old_prices):
            series[d] = float(p)
        series.update(fresh[t])
        merged[t] = series

    # Align on common trading days (inner join).
    common = None
    for t in TICKERS:
        s = set(merged[t])
        common = s if common is None else common & s
    if not common:
        print("FAILED: no common trading days after merge")
        return 1
    dates = sorted(common)
    prices = {t: [round(merged[t][d], 4) for d in dates] for t in TICKERS}

    # --- Validation: never shrink history or move the end backwards. ---
    if len(dates) < old_days:
        print(f"FAILED: trading days would shrink {old_days} -> {len(dates)}")
        return 1
    if dates[-1] < old_end:
        print(f"FAILED: end date would move back {old_end} -> {dates[-1]}")
        return 1
    for t in TICKERS:
        if len(prices[t]) != len(dates):
            print(f"FAILED: {t} has {len(prices[t])} prices for {len(dates)} dates")
            return 1
        if any(p is None or p != p or p <= 0 for p in prices[t]):
            print(f"FAILED: {t} has missing/invalid prices")
            return 1

    # --- Stats (simple daily returns, 252 trading days/year) ---
    rets = {}
    for t in TICKERS:
        p = np.array(prices[t], dtype=float)
        rets[t] = p[1:] / p[:-1] - 1.0

    stats = {}
    for t in TICKERS:
        r = rets[t]
        ann_ret = float(r.mean() * 252)
        ann_vol = float(r.std(ddof=1) * np.sqrt(252))
        p = np.array(prices[t], dtype=float)
        peak = np.maximum.accumulate(p)
        dd = p / peak - 1.0
        stats[t] = {
            "ann_return": round(ann_ret, 6),
            "ann_vol": round(ann_vol, 6),
            "max_drawdown": round(float(dd.min()), 6),
            "total_return": round(float(p[-1] / p[0] - 1.0), 6),
        }

    R = np.column_stack([rets[t] for t in TICKERS])
    corr = np.corrcoef(R, rowvar=False)
    correlation = [[round(float(corr[i, j]), 4) for j in range(len(TICKERS))]
                   for i in range(len(TICKERS))]

    out = {
        "source": "Yahoo Finance (query1.finance.yahoo.com chart API)",
        "fetched_at": datetime.now(CHICAGO).date().isoformat(),
        "start_date": dates[0],
        "end_date": dates[-1],
        "trading_days": len(dates),
        "tickers": TICKERS,
        "labels": LABELS,
        "treasury_proxy": "IEF",
        "treasury_proxy_note": "Treasury bonds are represented by the IEF ETF (iShares 7-10 Year Treasury Bond ETF).",
        "dates": dates,
        "prices": prices,
        "stats": stats,
        "correlation": correlation,
    }

    # Only write when something actually changed.
    if out == existing:
        print(f"NO CHANGE: data already current through {old_end} ({old_days} days)")
        return 0

    tmp = DATA_PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump(out, f)
    os.replace(tmp, DATA_PATH)
    print(f"UPDATED: {dates[0]} .. {dates[-1]} ({len(dates)} trading days, "
          f"was {old_days} through {old_end})")
    print(json.dumps(stats, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())

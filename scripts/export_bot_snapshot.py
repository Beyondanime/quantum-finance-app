#!/usr/bin/env python3
"""Export the trading bot's paper-only forward-test state into the
Quantum Finance app as public/bot.json.

Read-only on the bot side: reads ~/workspace/trading-bot/data/
forward_tracker.json + forward_journal.jsonl, writes a small public
snapshot (no keys, no account data — env names report absent/present
only). Run after each forward close/scan to refresh the dashboard:

    python3 scripts/export_bot_snapshot.py
"""
import json
import pathlib

BOT = pathlib.Path.home() / "workspace" / "trading-bot"
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "bot.json"


def main() -> None:
    tracker = json.loads((BOT / "data" / "forward_tracker.json").read_text())
    journal = []
    jf = BOT / "forward_journal.jsonl"
    if jf.exists():
        for line in jf.read_text().splitlines()[-40:]:
            try:
                journal.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    events = [
        {k: e.get(k) for k in ("kind", "date", "strategy", "tag", "side",
                                "skip_reason", "trades", "note") if e.get(k) is not None}
        for e in journal
        if e.get("kind") in ("skipped", "trade", "close_marker", "signal")
    ][-8:]
    snapshot = {
        "updated_ct": tracker.get("updated_ct"),
        "mode": tracker.get("mode"),
        "live_orders": tracker.get("live_orders"),
        "eval": tracker.get("eval"),
        "data_source": tracker.get("data_source"),
        "api_env_names": tracker.get("api_env_names"),
        "strategies": tracker.get("strategies"),
        "last_close": tracker.get("last_close"),
        "recent_events": events,
        "risk_limits": {
            "risk_per_trade_usd": 100,
            "max_trades_per_day": 2,
            "daily_loss_cap_r": -2,
            "mes_usd_per_point": 5,
            "skip_stop_over_points": 20,
        },
    }
    OUT.write_text(json.dumps(snapshot, indent=1) + "\n")
    print(f"wrote {OUT} updated_ct={snapshot['updated_ct']}")


if __name__ == "__main__":
    main()

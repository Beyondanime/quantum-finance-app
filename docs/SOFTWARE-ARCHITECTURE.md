# Quantum Finance + Trading Bot — software architecture

Goal (Jaylen, Dec 28, 2026): one software product — bot decides *when*,
optimizer decides *how much / where money sits*, dashboard shows both.
Paper/research only until a strategy proves an edge forward.

## Today (v0, this repo)
- **Frontend**: Next.js static export (GitHub Pages). Routes: Home,
  Dashboard (`/dashboard`), Optimizer, Stocks, Risk, Scenarios, Quantum.
  Auth UI via Supabase (login/signup/profile exist).
- **Compute in browser**: classical Markowitz + simulated QAOA
  (`lib/qfa.ts`, seeded/deterministic), regime + MES sizing (`lib/bot.ts`).
- **Data layer**: `public/data.json` (Yahoo daily closes, refreshed by
  `scripts/refresh_data.py`, market-hours cron) and `public/bot.json`
  (bot forward-test snapshot via `scripts/export_bot_snapshot.py` —
  run after each bot close/scan; read-only, no keys/account data).
- **Bot**: `~/workspace/trading-bot` — MES ORB15 + NNFX forward paper
  test, journal + tracker are source of truth. Dashboard only reads a
  snapshot; it cannot place orders.

## Next (v1 backend)
- **Backend API** (small service, e.g. Cloud Run/Fly free tier):
  endpoints for signals, journal, optimizer runs, regime; scheduled
  jobs replace local crons; bot writes journal rows to Postgres
  (Supabase) instead of JSONL snapshots.
- **Data**: Databento intraday futures (MES) replaces delayed Yahoo
  ES=F proxy. Key lives ONLY in backend env/secret manager, set by
  Jaylen in the host console — never in chat, files, or frontend.
  (Databento uses basic-auth API key; it cannot go through Muse's
  API vault, so backend env is the route.) Finnhub/TwelveData optional
  for equities quotes.
- **Paper execution**: Alpaca paper API from backend only; keys in
  backend env. Fills reconcile against journal.
- **Quantum**: keep simulator; optional IBM Quantum token (backend
  env) for real-hardware runs labeled as experiments. No advantage
  claimed without measured evidence.

## Later (v2 product)
- **Users/auth**: Supabase auth already present; per-user paper
  portfolios, watchlists, saved optimizer runs, alerts.
- **Billing**: only after users + proven value; research-tool
  subscription, never paid signals/advice without licensing review.
- **Live trading**: gated — forward expectancy ≥ +0.15R over 200+
  trades per strategy, kill rule honored, explicit per-account
  approval, broker/Topstep rules review. Default stays paper.

## Hard rules
- No live orders, no eval, no financial advice, no return promises.
- Secrets never in chat/files/frontend; backend env only.
- Every number labeled with source + as-of date; n shown honestly.

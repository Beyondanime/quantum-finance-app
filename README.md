# Quantum Finance Analytics — multi-page app

Classical (Markowitz) vs quantum (QAOA) portfolio optimization on real
market data — as a multi-page Next.js app with signup and invites.

**Live:** (Vercel URL added on deploy)

## Pages

- `/` Home — verdict first, links to the tools, signup CTA
- `/optimizer` — the first slice: classical vs QAOA on the $10,000 example
  portfolio, amount + risk controls, frontier chart, stats, correlation
- `/stocks` — per-asset analysis for AAPL / MSFT / NVDA / SPY / IEF with
  price sparklines and the correlation grid
- `/risk` — portfolio risk metrics (volatility, worst drop, Sharpe,
  concentration, correlation) at Low / Medium / High risk
- `/scenarios` — what-if sliders (market moves X%, one stock drops Y%),
  clearly labelled hypothetical, not predictions
- `/quantum` — QAOA explainer (5 qubits, p=3, simulator not hardware)
  plus the QAOA result and comparison
- `/login`, `/signup`, `/profile` — Supabase Auth + invite links

## Math — verified, unchanged

All numbers are computed live in the browser from `public/data.json`
(real Yahoo Finance daily closes, Dec 9, 2024 → Dec 7, 2026, 500 trading
days) through `lib/qfa.ts`, a faithful TypeScript port of the verified
`app.js` from the static first slice. Verified numbers at Medium risk,
$10,000:

| | Classical (max-Sharpe) | QAOA p=3 (AAPL, SPY, IEF) |
|---|---|---|
| Sharpe | **0.63** | 0.55 |
| Expected return | 20.05% | 11.84% |
| Volatility | 25.52% | 14.19% |
| Max drawdown | −30.27% | −16.60% |

Verify the port:

```bash
node test.js            # original checks, against the untouched static app.js (in ../quantum-finance)
npm run test:port       # scripts/compare-port.js — seeded bit-identical
                        # comparison of the TS port vs app.js + the same
                        # assertions run against the port
```

## Auth & invites (Supabase)

The app runs fully without Supabase configured — tools work, auth pages
show a clear "sign-in isn't set up yet" state. To enable accounts:

1. Create a **dedicated** Supabase project for QFA (do NOT reuse the Prop
   Flex project).
2. Run `supabase/migrations/001_profiles_referrals.sql` in the SQL editor
   (profiles + referrals tables, RLS, explicit Data API GRANTs, and a
   `resolve_referral(code)` SECURITY DEFINER function).
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
   `NEXT_PUBLIC_APP_URL` (see `.env.example`).

Each user gets a referral code (first 8 chars of their user id) and an
invite link `https://<app-url>/signup?ref=<code>`. A signup arriving with
`?ref=` records `referred_by`; the profile page shows the link (copy
button) and the count of signups via their code. No rewards — just the
count.

## Develop / deploy

```bash
npm install
npm run dev        # http://localhost:3000
npx tsc --noEmit   # typecheck
npm run build
```

Deployed on Vercel (free tier). No Supabase env vars are set on the
deployment until the project exists — the app handles their absence.

## Cost

$0. Next.js on Vercel free tier, Supabase free tier (when configured),
no paid APIs, no paywall, no subscriptions.

## Disclaimer

A research and learning tool — not investment advice. Past performance
doesn't predict future results. The quantum run is a software simulator,
not real quantum hardware.

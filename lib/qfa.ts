/**
 * Quantum Finance Analytics — math library (TypeScript port of the
 * verified first-slice app.js; no numbers changed, same algorithms,
 * same call order. Randomness flows through a seeded PRNG — see the
 * "seeded RNG" section below — so results are reproducible).
 *
 * Classical: Markowitz mean-variance — random Dirichlet search + pairwise
 * transfer hill-climb for max-Sharpe, min-variance, max-return, frontier.
 * QAOA: 5-qubit statevector simulator (p=1..3, grid + Nelder-Mead) on a
 * binary asset-selection QUBO; the selected subset is equal-weighted.
 *
 * Risk-free rate RF = 0.04 (assumption, approx. current T-bill yield).
 */

export const RF = 0.04;
export const P_COUNT = 0.2; // QUBO penalty for deviating from target asset count

export type RiskLevel = "low" | "medium" | "high";

export interface RiskConfig {
  label: string;
  lam: number;
  k: number;
  classical: "minVar" | "maxSharpe" | "maxReturn";
}

export const RISK: Record<RiskLevel, RiskConfig> = {
  low: { label: "Low", lam: 2.0, k: 4, classical: "minVar" },
  medium: { label: "Medium", lam: 1.0, k: 3, classical: "maxSharpe" },
  high: { label: "High", lam: 0.5, k: 2, classical: "maxReturn" },
};

export interface ReturnsData {
  perAsset: number[][];
  byDay: number[][];
}

export interface MeanCov {
  mu: number[];
  cov: number[][];
}

export interface PortfolioMetrics {
  ret: number;
  vol: number;
  sharpe: number;
  maxDD: number;
}

export interface FrontierPoint {
  vol: number;
  ret: number;
}

export interface ClassicalResult {
  maxSharpe: { w: number[] };
  minVar: { w: number[] };
  maxReturn: { w: number[] };
  frontier: FrontierPoint[];
  cloud: FrontierPoint[];
}

export interface TopState {
  bits: number[];
  prob: number;
  cost: number;
}

export interface QaoaResult {
  bits: number[];
  prob: number;
  modeBits: number[];
  modeProb: number;
  expCost: number;
  layers: number;
  angles: number[];
  topStates: TopState[];
  quboScale: number;
}

/* ---------------- seeded RNG (determinism) ---------------- */

// Every random draw in this module flows through `rng` — never through
// Math.random() directly. lib/data.ts seeds it with a fixed constant at
// the start of computeAll(), so every page load replays the identical
// random stream and produces identical portfolios. Without this, the
// classical Dirichlet search and the QAOA random starts drew a fresh
// stream on every load and the Home numbers drifted (different Sharpes
// and different QAOA subsets from load to load).
//
// The default delegates to the global Math.random at call time (not a
// captured reference), so callers that seed Math.random — e.g. the
// scripts/compare-port.js port check — still control the stream until
// setQfaSeed() is called.
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rng: () => number = () => Math.random();

/** Seed the RNG used by dirichlet() and randStart(). */
export function setQfaSeed(seed: number): void {
  rng = mulberry32(seed);
}

/** Restore unseeded Math.random (port checks / tests only). */
export function resetQfaRandom(): void {
  rng = () => Math.random();
}

/* ---------------- data / stats ---------------- */

// prices: {ticker: [close, ...]} in date order.
export function computeReturns(
  prices: Record<string, number[]>,
  tickers: string[],
): ReturnsData {
  const perAsset = tickers.map((t) => {
    const p = prices[t];
    const out: number[] = [];
    for (let i = 1; i < p.length; i++) out.push(p[i] / p[i - 1] - 1);
    return out;
  });
  const byDay: number[][] = [];
  for (let d = 0; d < perAsset[0].length; d++) {
    byDay.push(perAsset.map((a) => a[d]));
  }
  return { perAsset, byDay };
}

// Annualized mean vector and covariance (sample covariance, ddof=1, x252).
export function meanCov(perAsset: number[][]): MeanCov {
  const n = perAsset.length;
  const T = perAsset[0].length;
  const mu = perAsset.map((r) => {
    let s = 0;
    for (let i = 0; i < T; i++) s += r[i];
    return (s / T) * 252;
  });
  const cov: number[][] = [];
  for (let i = 0; i < n; i++) {
    cov[i] = [];
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let d = 0; d < T; d++)
        s += (perAsset[i][d] - mu[i] / 252) * (perAsset[j][d] - mu[j] / 252);
      cov[i][j] = (s / (T - 1)) * 252;
    }
  }
  return { mu, cov };
}

export function corrMatrix(perAsset: number[][], mu: number[]): number[][] {
  const n = perAsset.length;
  const T = perAsset[0].length;
  const sd = perAsset.map((r, i) => {
    const m = mu[i] / 252;
    let s = 0;
    for (let d = 0; d < T; d++) s += (r[d] - m) * (r[d] - m);
    return Math.sqrt(s / (T - 1));
  });
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    out[i] = [];
    for (let j = 0; j < n; j++) {
      let s = 0;
      const mi = mu[i] / 252;
      const mj = mu[j] / 252;
      for (let d = 0; d < T; d++)
        s += (perAsset[i][d] - mi) * (perAsset[j][d] - mj);
      out[i][j] = s / (T - 1) / (sd[i] * sd[j]);
    }
  }
  return out;
}

// Identical metric computation for BOTH portfolios (fair comparison).
export function portfolioMetrics(
  w: number[],
  mu: number[],
  cov: number[][],
  byDay: number[][],
): PortfolioMetrics {
  const n = w.length;
  let ret = 0;
  for (let i = 0; i < n; i++) ret += w[i] * mu[i];
  let v = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) v += w[i] * w[j] * cov[i][j];
  const vol = Math.sqrt(Math.max(v, 0));
  const sharpe = vol > 0 ? (ret - RF) / vol : 0;
  let val = 1;
  let peak = 1;
  let mdd = 0;
  for (let d = 0; d < byDay.length; d++) {
    let pr = 0;
    for (let i = 0; i < n; i++) pr += w[i] * byDay[d][i];
    val *= 1 + pr;
    if (val > peak) peak = val;
    const dd = val / peak - 1;
    if (dd < mdd) mdd = dd;
  }
  return { ret, vol, sharpe, maxDD: mdd };
}

/* ---------------- classical optimization ---------------- */

function dirichlet(n: number): number[] {
  const w: number[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    w.push(-Math.log(rng()));
    s += w[i];
  }
  return w.map((x) => x / s);
}

// Pairwise-transfer hill-climb on the simplex. objective: lower = better.
export function hillClimb(
  objective: (w: number[]) => number,
  w0: number[],
  maxIter?: number,
): { w: number[]; value: number } {
  const n = w0.length;
  let w = w0.slice();
  let best = objective(w);
  let step = 0.05;
  for (let it = 0; it < (maxIter || 2000); it++) {
    let improved = false;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j || w[j] < step) continue;
        const w2 = w.slice();
        w2[i] += step;
        w2[j] -= step;
        const v = objective(w2);
        if (v < best - 1e-12) {
          w = w2;
          best = v;
          improved = true;
        }
      }
    }
    if (!improved) {
      step *= 0.5;
      if (step < 1e-6) break;
    }
  }
  return { w, value: best };
}

export function sharpeOf(w: number[], mu: number[], cov: number[][]): number {
  let ret = 0;
  let v = 0;
  for (let i = 0; i < w.length; i++) ret += w[i] * mu[i];
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < w.length; j++) v += w[i] * w[j] * cov[i][j];
  const vol = Math.sqrt(Math.max(v, 0));
  return vol > 0 ? (ret - RF) / vol : -Infinity;
}

export function volOf(w: number[], cov: number[][]): number {
  let v = 0;
  for (let i = 0; i < w.length; i++)
    for (let j = 0; j < w.length; j++) v += w[i] * w[j] * cov[i][j];
  return Math.sqrt(Math.max(v, 0));
}

// Random search + hill-climb. Returns maxSharpe, minVar, maxReturn and a
// refined efficient-frontier point set [{vol, ret}].
export function classical(
  mu: number[],
  cov: number[][],
  samples?: number,
): ClassicalResult {
  samples = samples || 60000;
  const n = mu.length;
  const cloud: FrontierPoint[] = [];
  let bestSharpe: { w: number[] | null; s: number } = { w: null, s: -Infinity };
  let bestVar: { w: number[] | null; v: number } = { w: null, v: Infinity };
  for (let s = 0; s < samples; s++) {
    const w = dirichlet(n);
    const sh = sharpeOf(w, mu, cov);
    const v = volOf(w, cov);
    let ret = 0;
    for (let i = 0; i < n; i++) ret += w[i] * mu[i];
    cloud.push({ vol: v, ret });
    if (sh > bestSharpe.s) bestSharpe = { w, s: sh };
    if (v < bestVar.v) bestVar = { w, v };
  }
  const ms = hillClimb((w) => -sharpeOf(w, mu, cov), bestSharpe.w as number[]);
  const mv = hillClimb(
    (w) => {
      const v = volOf(w, cov);
      return v * v;
    },
    bestVar.w as number[],
  );
  const maxRet = {
    w: mu.map((m, i) => (i === mu.indexOf(Math.max.apply(null, mu)) ? 1 : 0)),
  };
  // Refined frontier: min-variance for target returns between minVar
  // and maxReturn, via a penalty objective + hill-climb.
  let rMin = 0;
  for (let i = 0; i < n; i++) rMin += mv.w[i] * mu[i];
  const rMax = Math.max.apply(null, mu);
  const frontier: FrontierPoint[] = [];
  const steps = 14;
  for (let k = 0; k <= steps; k++) {
    const target = rMin + (rMax - rMin) * (k / steps);
    const res = hillClimb((w) => {
      let r = 0;
      for (let i = 0; i < n; i++) r += w[i] * mu[i];
      const v = volOf(w, cov);
      return v * v + 200 * (r - target) * (r - target);
    }, mv.w);
    let fr = 0;
    for (let i2 = 0; i2 < n; i2++) fr += res.w[i2] * mu[i2];
    frontier.push({ vol: volOf(res.w, cov), ret: fr });
  }
  // Upper envelope, sorted by vol.
  frontier.sort((a, b) => a.vol - b.vol);
  const env: FrontierPoint[] = [];
  let maxR = -Infinity;
  frontier.forEach((p) => {
    if (p.ret > maxR + 1e-9) {
      env.push(p);
      maxR = p.ret;
    }
  });
  return {
    maxSharpe: { w: ms.w },
    minVar: { w: mv.w },
    maxReturn: { w: maxRet.w },
    frontier: env,
    cloud,
  };
}

/* ---------------- QAOA (5-qubit statevector simulator) ---------------- */

export interface QuboCoefficients {
  c: number[];
  cPair: number[][];
  scale: number;
}

// QUBO coefficients for subset selection. Maximize:
//   f(x) = (1/k) sum mu_i x_i - lam (1/k^2) sum_ij cov_ij x_i x_j
//          - P (sum x_i - k)^2
// Coefficients are scaled so max |c| = 1 (keeps QAOA angles sane).
export function quboCoefficients(
  mu: number[],
  cov: number[][],
  lam: number,
  k: number,
): QuboCoefficients {
  const n = mu.length;
  const c: number[] = [];
  const cPair: number[][] = [];
  for (let i = 0; i < n; i++) {
    c.push(mu[i] / k - (lam * cov[i][i]) / (k * k) - P_COUNT * (1 - 2 * k));
  }
  for (let i = 0; i < n; i++) {
    cPair[i] = [];
    for (let j = 0; j < n; j++)
      cPair[i][j] =
        j > i ? (-2 * lam * cov[i][j]) / (k * k) - 2 * P_COUNT : 0;
  }
  let m = 0;
  c.forEach((v) => {
    m = Math.max(m, Math.abs(v));
  });
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) m = Math.max(m, Math.abs(cPair[i][j]));
  const s = 1 / m;
  return {
    c: c.map((v) => v * s),
    cPair: cPair.map((row) => row.map((v) => v * s)),
    scale: s,
  };
}

// Cost to MINIMIZE for a bitstring (array of 0/1, index = asset).
export function quboCost(bits: number[], c: number[], cPair: number[][]): number {
  let f = 0;
  for (let i = 0; i < bits.length; i++) if (bits[i]) f += c[i];
  for (let i = 0; i < bits.length; i++)
    for (let j = i + 1; j < bits.length; j++) {
      if (bits[i] && bits[j]) f += cPair[i][j];
    }
  return -f;
}

// All 32 basis-state costs for the QUBO (bit q of index = asset q).
export function costTable(c: number[], cPair: number[][]): Float64Array {
  const n = c.length;
  const N = 1 << n;
  const out = new Float64Array(N);
  for (let s = 0; s < N; s++) {
    const bits: number[] = [];
    for (let q = 0; q < n; q++) bits.push((s >> q) & 1);
    out[s] = quboCost(bits, c, cPair);
  }
  return out;
}

export interface QaoaRun {
  probs: Float64Array;
  expCost: number;
  bestState: number;
}

// One QAOA run: state is a Float64Array of 64 (interleaved re, im).
// angles: [g1, b1, g2, b2, ...] for p layers.
export function runQAOA(cost: Float64Array, angles: number[]): QaoaRun {
  const N = cost.length;
  const n = Math.round(Math.log2(N));
  const state = new Float64Array(2 * N);
  const amp = 1 / Math.sqrt(N);
  for (let i = 0; i < N; i++) {
    state[2 * i] = amp;
    state[2 * i + 1] = 0;
  }
  const p = angles.length / 2;
  for (let layer = 0; layer < p; layer++) {
    const g = angles[2 * layer];
    const b = angles[2 * layer + 1];
    // Cost unitary: exp(-i g C(s)) on each amplitude.
    for (let s = 0; s < N; s++) {
      const th = g * cost[s];
      const co = Math.cos(th);
      const si = Math.sin(th);
      const re = state[2 * s];
      const im = state[2 * s + 1];
      state[2 * s] = re * co + im * si;
      state[2 * s + 1] = im * co - re * si;
    }
    // Mixer: exp(-i b sum X_q) = Rx(2b) on every qubit.
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    for (let q = 0; q < n; q++) {
      const mask = 1 << q;
      for (let s2 = 0; s2 < N; s2++) {
        if (s2 & mask) continue;
        const t = s2 | mask;
        const r0 = state[2 * s2];
        const i0 = state[2 * s2 + 1];
        const r1 = state[2 * t];
        const i1 = state[2 * t + 1];
        state[2 * s2] = cb * r0 + sb * i1;
        state[2 * s2 + 1] = cb * i0 - sb * r1;
        state[2 * t] = sb * i0 + cb * r1;
        state[2 * t + 1] = -sb * r0 + cb * i1;
      }
    }
  }
  const probs = new Float64Array(N);
  let expCost = 0;
  let best = 0;
  for (let s3 = 0; s3 < N; s3++) {
    const pr =
      state[2 * s3] * state[2 * s3] + state[2 * s3 + 1] * state[2 * s3 + 1];
    probs[s3] = pr;
    expCost += pr * cost[s3];
    if (pr > probs[best]) best = s3;
  }
  return { probs, expCost, bestState: best };
}

// Nelder-Mead (minimize f over an array). Standard implementation.
export function nelderMead(
  f: (x: number[]) => number,
  x0: number[],
  step?: number,
  maxIter?: number,
): { x: number[]; f: number } {
  const n = x0.length;
  step = step || 0.5;
  maxIter = maxIter || 400;
  let simplex: number[][] = [x0.slice()];
  for (let i = 0; i < n; i++) {
    const x = x0.slice();
    x[i] += step;
    simplex.push(x);
  }
  let vals = simplex.map(f);
  function sortSimplex() {
    const idx = simplex
      .map((_, i) => i)
      .sort((a, b) => vals[a] - vals[b]);
    simplex = idx.map((i) => simplex[i]);
    vals = idx.map((i) => vals[i]);
  }
  for (let iter = 0; iter < maxIter; iter++) {
    sortSimplex();
    // centroid of all but the worst
    const cen = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) cen[j] += simplex[i][j] / n;
    const xr = cen.map((c, j) => c + (c - simplex[n][j]));
    const fr = f(xr);
    if (fr < vals[0]) {
      const xe = cen.map((c, j) => c + 2 * (c - simplex[n][j]));
      const fe = f(xe);
      if (fe < fr) {
        simplex[n] = xe;
        vals[n] = fe;
      } else {
        simplex[n] = xr;
        vals[n] = fr;
      }
    } else if (fr < vals[n - 1]) {
      simplex[n] = xr;
      vals[n] = fr;
    } else {
      const xc = cen.map((c, j) => c + 0.5 * (simplex[n][j] - c));
      const fc = f(xc);
      if (fc < vals[n]) {
        simplex[n] = xc;
        vals[n] = fc;
      } else {
        for (let i2 = 1; i2 <= n; i2++) {
          simplex[i2] = simplex[i2].map(
            (v, j) => simplex[0][j] + 0.5 * (v - simplex[0][j]),
          );
          vals[i2] = f(simplex[i2]);
        }
      }
    }
    // convergence: simplex small
    let spread = 0;
    for (let i3 = 1; i3 <= n; i3++) {
      for (let j3 = 0; j3 < n; j3++)
        spread = Math.max(spread, Math.abs(simplex[i3][j3] - simplex[0][j3]));
    }
    if (spread < 1e-6) break;
  }
  sortSimplex();
  return { x: simplex[0], f: vals[0] };
}

// Full QAOA: optimize p=1 by grid + Nelder-Mead (several starts),
// then p=2 and p=3 warm-started from the previous best; keep the
// angles with the lowest expected cost.
//
// Readout: QAOA outputs a DISTRIBUTION over subsets. As on real
// hardware, we take the best-scoring subset among the most probable
// states and report its probability honestly.
export function qaoaSelect(
  mu: number[],
  cov: number[][],
  lam: number,
  k: number,
): QaoaResult {
  const qb = quboCoefficients(mu, cov, lam, k);
  const cost = costTable(qb.c, qb.cPair);
  function expCostFor(angles: number[]): number {
    return runQAOA(cost, angles).expCost;
  }
  function randStart(p: number): number[] {
    const a: number[] = [];
    for (let i = 0; i < 2 * p; i++) a.push(rng() * 2 * Math.PI);
    return a;
  }
  // p=1: fine grid, then Nelder-Mead from the top 3 grid points plus
  // two random starts.
  const grid: { a: number[]; f: number }[] = [];
  for (let gi = 0; gi < 32; gi++) {
    for (let bi = 0; bi < 16; bi++) {
      const g = (gi * Math.PI) / 16;
      const b = (bi * Math.PI) / 16;
      grid.push({ a: [g, b], f: expCostFor([g, b]) });
    }
  }
  grid.sort((x, y) => x.f - y.f);
  let best: { x: number[]; f: number } = { x: grid[0].a, f: grid[0].f };
  const starts1 = [grid[0].a, grid[1].a, grid[2].a, randStart(1), randStart(1)];
  starts1.forEach((s) => {
    const r = nelderMead(expCostFor, s, 0.3, 300);
    if (r.f < best.f) best = r;
  });
  // p=2: warm start from p=1 (duplicated) + two random starts.
  const starts2 = [
    [best.x[0], best.x[1], best.x[0], best.x[1]],
    [best.x[0], best.x[1], 0.1, 0.1],
    randStart(2),
    randStart(2),
  ];
  starts2.forEach((s) => {
    const r = nelderMead(expCostFor, s, 0.3, 400);
    if (r.f < best.f) best = r;
  });
  // p=3: warm start from the p=2 best.
  const s3 =
    best.x.length === 4
      ? [best.x[0], best.x[1], best.x[2], best.x[3], best.x[2], best.x[3]]
      : best.x;
  const r3 = nelderMead(expCostFor, s3, 0.3, 400);
  if (r3.f < best.f) best = r3;
  const angles = best.x;
  const p = angles.length / 2;
  const run = runQAOA(cost, angles);
  const n = mu.length;
  // Top states by probability; pick the lowest-cost one among them.
  const order = Array.from({ length: cost.length }, (_, i) => i).sort(
    (a, b) => run.probs[b] - run.probs[a],
  );
  const top = order.slice(0, 8);
  let chosen = top[0];
  top.forEach((s) => {
    if (cost[s] < cost[chosen]) chosen = s;
  });
  const mode = order[0];
  function bitsOf(s: number): number[] {
    const bs: number[] = [];
    for (let q = 0; q < n; q++) bs.push((s >> q) & 1);
    return bs;
  }
  const bits = bitsOf(chosen);
  if (bits.reduce((a, b) => a + b, 0) === 0) {
    const bi2 = mu.indexOf(Math.max.apply(null, mu));
    bits[bi2] = 1;
  }
  const topStates = order.slice(0, 5).map((s) => ({
    bits: bitsOf(s),
    prob: run.probs[s],
    cost: cost[s],
  }));
  return {
    bits,
    prob: run.probs[chosen],
    modeBits: bitsOf(mode),
    modeProb: run.probs[mode],
    expCost: run.expCost,
    layers: p,
    angles,
    topStates,
    quboScale: qb.scale,
  };
}

// Equal-weight allocation over a selected subset.
export function equalWeight(bits: number[]): number[] {
  const k = bits.reduce((a, b) => a + b, 0);
  return bits.map((b) => (b ? 1 / k : 0));
}

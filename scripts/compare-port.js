/* Port-fidelity check for lib/qfa.ts vs the verified ~/workspace/quantum-finance/app.js.
 *
 * 1. Compiles lib/qfa.ts to /tmp with tsc (no project config needed).
 * 2. Seeds Math.random identically (mulberry32) before each stochastic
 *    call in BOTH libs, so the same random sequence feeds the same
 *    algorithm — outputs must then match to 1e-12.
 * 3. Re-runs the key assertions from the original test.js against the
 *    TS port (verified numbers: classical Sharpe 0.63, QAOA 0.55, etc.).
 *
 * Run: npm run test:port   (or: node scripts/compare-port.js)
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const OUT = "/tmp/qfa-port-ts";
const SRC = path.join(ROOT, "lib", "qfa.ts");
const ORIG = require("/home/hatch/workspace/quantum-finance/app.js");
const D = JSON.parse(
  fs.readFileSync("/home/hatch/workspace/quantum-finance/data.json", "utf8"),
);

execSync(
  `npx tsc "${SRC}" --outDir "${OUT}" --module commonjs --target es2020 --skipLibCheck --esModuleInterop`,
  { cwd: ROOT, stdio: "pipe" },
);
const TS = require(path.join(OUT, "qfa.js"));

let failures = 0;
function check(name, ok, detail) {
  console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  — " + detail : ""));
  if (!ok) failures++;
}
function approx(a, b, tol) {
  return Math.abs(a - b) <= tol;
}

// Deterministic PRNG so both libs see the identical random sequence.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function withSeed(seed, fn) {
  const origRandom = Math.random;
  Math.random = mulberry32(seed);
  try {
    return fn();
  } finally {
    Math.random = origRandom;
  }
}

function deepClose(a, b, tol, label) {
  if (typeof a === "number" && typeof b === "number") {
    if (!approx(a, b, tol)) {
      check(label, false, `got ${a} want ${b}`);
      return false;
    }
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      check(label, false, `length ${a.length} vs ${b.length}`);
      return false;
    }
    return a.every((v, i) => deepClose(v, b[i], tol, `${label}[${i}]`));
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    return Object.keys(b).every((k) => deepClose(a[k], b[k], tol, `${label}.${k}`));
  }
  if (a !== b) {
    check(label, false, `got ${a} want ${b}`);
    return false;
  }
  return true;
}

const T = D.tickers;

// ---- 1. deterministic functions (no randomness) ----
const retsO = ORIG.computeReturns(D.prices, T);
const retsT = TS.computeReturns(D.prices, T);
check("computeReturns identical", deepClose(retsT, retsO, 1e-12, "computeReturns"));
const mcO = ORIG.meanCov(retsO.perAsset);
const mcT = TS.meanCov(retsT.perAsset);
check("meanCov identical", deepClose(mcT, mcO, 1e-12, "meanCov"));
const corrO = ORIG.corrMatrix(retsO.perAsset, mcO.mu);
const corrT = TS.corrMatrix(retsT.perAsset, mcT.mu);
check("corrMatrix identical", deepClose(corrT, corrO, 1e-12, "corrMatrix"));
check("RF identical", TS.RF === ORIG.RF, `TS ${TS.RF} vs orig ${ORIG.RF}`);
check("RISK identical", deepClose(TS.RISK, ORIG.RISK, 1e-12, "RISK"));

const mO = (w) => ORIG.portfolioMetrics(w, mcO.mu, mcO.cov, retsO.byDay);
const mT = (w) => TS.portfolioMetrics(w, mcT.mu, mcT.cov, retsT.byDay);
const wTest = [0.4, 0.1, 0.1, 0.3, 0.1];
check(
  "portfolioMetrics identical",
  deepClose(mT(wTest), mO(wTest), 1e-12, "portfolioMetrics"),
);

// QUBO helpers (deterministic).
const qbO = ORIG.quboCoefficients(mcO.mu, mcO.cov, 1.0, 3);
const qbT = TS.quboCoefficients(mcT.mu, mcT.cov, 1.0, 3);
check("quboCoefficients identical", deepClose(qbT, qbO, 1e-12, "quboCoefficients"));
const ctO = ORIG.costTable(qbO.c, qbO.cPair);
const ctT = TS.costTable(qbT.c, qbT.cPair);
check(
  "costTable identical",
  deepClose(Array.from(ctT), Array.from(ctO), 1e-12, "costTable"),
);
const runO = ORIG.runQAOA(ctO, [0.7, 0.4, 0.3, 0.9, 1.2, 0.5]);
const runT = TS.runQAOA(ctT, [0.7, 0.4, 0.3, 0.9, 1.2, 0.5]);
check(
  "runQAOA identical",
  deepClose(
    { probs: Array.from(runT.probs), expCost: runT.expCost },
    { probs: Array.from(runO.probs), expCost: runO.expCost },
    1e-12,
    "runQAOA",
  ),
);

// ---- 2. stochastic functions with identical seeds ----
const clsO = withSeed(12345, () => ORIG.classical(mcO.mu, mcO.cov, 60000));
const clsT = withSeed(12345, () => TS.classical(mcT.mu, mcT.cov, 60000));
check(
  "classical (seeded) identical",
  deepClose(
    { ms: clsT.maxSharpe.w, mv: clsT.minVar.w, mr: clsT.maxReturn.w, fr: clsT.frontier },
    { ms: clsO.maxSharpe.w, mv: clsO.minVar.w, mr: clsO.maxReturn.w, fr: clsO.frontier },
    1e-12,
    "classical",
  ),
);

for (const level of ["low", "medium", "high"]) {
  const cfg = ORIG.RISK[level];
  const selO = withSeed(999, () =>
    ORIG.qaoaSelect(mcO.mu, mcO.cov, cfg.lam, cfg.k),
  );
  const selT = withSeed(999, () =>
    TS.qaoaSelect(mcT.mu, mcT.cov, cfg.lam, cfg.k),
  );
  check(
    `qaoaSelect ${level} (seeded) identical`,
    deepClose(
      { bits: selT.bits, prob: selT.prob, layers: selT.layers, angles: selT.angles },
      { bits: selO.bits, prob: selO.prob, layers: selO.layers, angles: selO.angles },
      1e-12,
      `qaoaSelect.${level}`,
    ),
  );
}

// ---- 3. original test.js assertions, run against the TS port ----
const cls = TS.classical(mcT.mu, mcT.cov, 60000);
function sum1(w) {
  return Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9;
}
const ms = mT(cls.maxSharpe.w);
check("TS maxSharpe Sharpe ~0.63", approx(ms.sharpe, 0.63, 0.02), `ts ${ms.sharpe.toFixed(3)}`);
check("TS maxSharpe return ~20.05%", approx(ms.ret, 0.2005, 0.01), `ts ${(ms.ret * 100).toFixed(2)}%`);
check("TS maxSharpe vol ~25.52%", approx(ms.vol, 0.2552, 0.01), `ts ${(ms.vol * 100).toFixed(2)}%`);
check("TS maxSharpe maxDD ~-30.27%", approx(ms.maxDD, -0.3027, 0.01), `ts ${(ms.maxDD * 100).toFixed(2)}%`);
check(
  "TS maxSharpe allocation AAPL 79.9 / SPY 20.1",
  approx(cls.maxSharpe.w[0], 0.799, 0.01) && approx(cls.maxSharpe.w[3], 0.201, 0.01),
  "w: " + T.map((t, i) => t + " " + (cls.maxSharpe.w[i] * 100).toFixed(1) + "%").join(", "),
);
const mv = mT(cls.minVar.w);
check("TS minVar vol ~5.31%", approx(mv.vol, 0.0531, 0.01), `ts ${(mv.vol * 100).toFixed(2)}%`);
check("TS maxReturn is 100% AAPL", cls.maxReturn.w[0] === 1);

const EXPECTED = {
  low: [1, 1, 0, 1, 1],
  medium: [1, 0, 0, 1, 1],
  high: [1, 0, 0, 1, 0],
};
const EXPECTED_SHARPE = { low: 0.42, medium: 0.55, high: 0.61 };
for (const level of ["low", "medium", "high"]) {
  const cfg = TS.RISK[level];
  const sel = TS.qaoaSelect(mcT.mu, mcT.cov, cfg.lam, cfg.k);
  const w = TS.equalWeight(sel.bits);
  const qm = mT(w);
  check(
    `TS QAOA ${level} subset matches brute-force`,
    sel.bits.join("") === EXPECTED[level].join(""),
    `got [${sel.bits.map((b, i) => (b ? T[i] : "")).filter(Boolean).join(",")}]`,
  );
  check(`TS QAOA ${level} weights sum to 1`, sum1(w));
  check(
    `TS QAOA ${level} Sharpe ~${EXPECTED_SHARPE[level]}`,
    approx(qm.sharpe, EXPECTED_SHARPE[level], 0.03),
    `ts ${qm.sharpe.toFixed(3)}`,
  );
  console.log(
    `  TS QAOA ${level}: ret ${(qm.ret * 100).toFixed(2)}% vol ${(qm.vol * 100).toFixed(2)}% ` +
      `Sharpe ${qm.sharpe.toFixed(2)} maxDD ${(qm.maxDD * 100).toFixed(2)}%`,
  );
}
const qmMed = mT(TS.equalWeight(TS.qaoaSelect(mcT.mu, mcT.cov, 1.0, 3).bits));
check(
  "TS medium: classical Sharpe beats QAOA Sharpe",
  ms.sharpe > qmMed.sharpe,
  `classical ${ms.sharpe.toFixed(2)} vs QAOA ${qmMed.sharpe.toFixed(2)}`,
);

console.log("\n" + (failures === 0 ? "ALL PORT CHECKS PASSED" : failures + " CHECK(S) FAILED"));
process.exit(failures === 0 ? 0 : 1);

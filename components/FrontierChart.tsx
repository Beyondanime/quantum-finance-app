"use client";

import type { ClassicalResult, PortfolioMetrics } from "@/lib/qfa";

/** Efficient-frontier SVG, ported from the verified static site (ui.js). */
export default function FrontierChart({
  classical,
  minVarM,
  maxSharpeM,
  maxReturnM,
  curClassicalM,
  curQaoaM,
}: {
  classical: ClassicalResult;
  minVarM: PortfolioMetrics;
  maxSharpeM: PortfolioMetrics;
  maxReturnM: PortfolioMetrics;
  curClassicalM: PortfolioMetrics;
  curQaoaM: PortfolioMetrics;
}) {
  const cloud = classical.cloud;
  const frontier = classical.frontier;
  const W = 720;
  const H = 420;
  const ML = 56;
  const MR = 16;
  const MT = 14;
  const MB = 42;
  const allVols = cloud.map((p) => p.vol);
  const allRets = cloud.map((p) => p.ret);
  const vMax =
    Math.max(...allVols, curQaoaM.vol, curClassicalM.vol) * 1.06;
  const rMax =
    Math.max(...allRets, curQaoaM.ret, curClassicalM.ret) * 1.08;
  const rMin = Math.min(0, Math.min(...allRets)) * 1.1;
  const X = (v: number) => ML + (v / vMax) * (W - ML - MR);
  const Y = (r: number) =>
    MT + (1 - (r - rMin) / (rMax - rMin)) * (H - MT - MB);

  const step = Math.max(1, Math.floor(cloud.length / 1500));
  const cloudPts = [];
  for (let i = 0; i < cloud.length; i += step) cloudPts.push(cloud[i]);
  const pts = frontier
    .map((p) => `${X(p.vol).toFixed(1)},${Y(p.ret).toFixed(1)}`)
    .join(" ");

  const gridV = [0, 0.1, 0.2, 0.3, 0.4, 0.5].filter((v) => v <= vMax);
  const gridR = [0, 0.05, 0.1, 0.15, 0.2, 0.25].filter((r) => r <= rMax);

  function marker(m: PortfolioMetrics, color: string, shape: string) {
    const cx = X(m.vol);
    const cy = Y(m.ret);
    if (shape === "diamond") {
      return (
        <rect
          key={shape + color}
          x={cx - 6}
          y={cy - 6}
          width={12}
          height={12}
          fill={color}
          stroke="#0a0d12"
          strokeWidth={1.5}
          transform={`rotate(45 ${cx} ${cy})`}
        />
      );
    }
    if (shape === "ring") {
      return (
        <circle
          key={shape + color}
          cx={cx}
          cy={cy}
          r={7}
          fill="none"
          stroke={color}
          strokeWidth={2.5}
        />
      );
    }
    return (
      <circle
        key={shape + color}
        cx={cx}
        cy={cy}
        r={5.5}
        fill={color}
        stroke="#0a0d12"
        strokeWidth={1.5}
      />
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Efficient frontier chart"
        >
          {gridV.map((v) => (
            <g key={`v${v}`}>
              <line
                x1={X(v)}
                y1={MT}
                x2={X(v)}
                y2={H - MB}
                stroke="#1e2532"
                strokeWidth={1}
              />
              <text
                x={X(v)}
                y={H - MB + 18}
                fill="#8b93a3"
                fontSize={11}
                textAnchor="middle"
              >
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {gridR.map((r) => (
            <g key={`r${r}`}>
              <line
                x1={ML}
                y1={Y(r)}
                x2={W - MR}
                y2={Y(r)}
                stroke="#1e2532"
                strokeWidth={1}
              />
              <text
                x={ML - 8}
                y={Y(r) + 4}
                fill="#8b93a3"
                fontSize={11}
                textAnchor="end"
              >
                {Math.round(r * 100)}%
              </text>
            </g>
          ))}
          <text
            x={(W - ML - MR) / 2 + ML}
            y={H - 6}
            fill="#8b93a3"
            fontSize={12}
            textAnchor="middle"
          >
            Risk — how much it swings
          </text>
          <text
            x={14}
            y={(H - MT - MB) / 2 + MT}
            fill="#8b93a3"
            fontSize={12}
            textAnchor="middle"
            transform={`rotate(-90 14 ${(H - MT - MB) / 2 + MT})`}
          >
            Expected return
          </text>
          {cloudPts.map((p, i) => (
            <circle
              key={i}
              cx={X(p.vol).toFixed(1)}
              cy={Y(p.ret).toFixed(1)}
              r={1.6}
              fill="#2a3345"
            />
          ))}
          <polyline
            points={pts}
            fill="none"
            stroke="#6d5cff"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {marker(minVarM, "#60a5fa", "dot")}
          {marker(maxSharpeM, "#fbbf24", "dot")}
          {marker(maxReturnM, "#4ade80", "dot")}
          {marker(curClassicalM, "#6d5cff", "ring")}
          {marker(curQaoaM, "#fbbf24", "diamond")}
        </svg>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#60a5fa]" />
          Steadiest mix
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
          Best return for the risk
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#4ade80]" />
          Highest return
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full border-2 border-[#6d5cff] bg-[#6d5cff]" />
          Classic (this portfolio)
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#fbbf24]" />
          Quantum
        </span>
      </div>
    </div>
  );
}

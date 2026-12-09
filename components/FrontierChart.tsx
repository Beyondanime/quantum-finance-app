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
          stroke="#000000"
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
        stroke="#000000"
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
            <text
              key={`v${v}`}
              x={X(v)}
              y={H - MB + 18}
              fill="#8E8E93"
              fontSize={11}
              textAnchor="middle"
            >
              {Math.round(v * 100)}%
            </text>
          ))}
          {gridR.map((r) => (
            <text
              key={`r${r}`}
              x={ML - 8}
              y={Y(r) + 4}
              fill="#8E8E93"
              fontSize={11}
              textAnchor="end"
            >
              {Math.round(r * 100)}%
            </text>
          ))}
          <text
            x={(W - ML - MR) / 2 + ML}
            y={H - 6}
            fill="#8E8E93"
            fontSize={12}
            textAnchor="middle"
          >
            Risk — how much it swings
          </text>
          <text
            x={14}
            y={(H - MT - MB) / 2 + MT}
            fill="#8E8E93"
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
              fill="#2C2C2E"
            />
          ))}
          <polyline
            points={pts}
            fill="none"
            stroke="#00C805"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {marker(minVarM, "#8E8E93", "dot")}
          {marker(maxSharpeM, "#00C805", "dot")}
          {marker(maxReturnM, "#FFFFFF", "dot")}
          {marker(curClassicalM, "#00C805", "ring")}
          {marker(curQaoaM, "#FFFFFF", "diamond")}
        </svg>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#8E8E93]" />
          Steadiest mix
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#00C805]" />
          Best return for the risk
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#FFFFFF]" />
          Highest return
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full border-2 border-[#00C805] bg-[#00C805]" />
          Classic (this portfolio)
        </span>
        <span>
          <span className="mr-1 inline-block h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#FFFFFF]" />
          Quantum
        </span>
      </div>
    </div>
  );
}

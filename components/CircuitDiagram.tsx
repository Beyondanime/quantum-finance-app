"use client";

/**
 * Schematic SVG of the QAOA circuit the simulator ran.
 * 5 qubit lines (one per asset) × p layers; each layer is a cost
 * block U(C, γ) followed by a mixer block U(B, β), labeled with the
 * actual tuned angles. Schematic only — no fake detail.
 */

interface CircuitDiagramProps {
  angles: number[];
  layers: number;
  tickers: string[];
}

const SUB = ["₁", "₂", "₃", "₄", "₅", "₆"];

export default function CircuitDiagram({
  angles,
  layers,
  tickers,
}: CircuitDiagramProps) {
  const n = tickers.length;
  const rowH = 48;
  const top = 40;
  const bottom = top + (n - 1) * rowH;
  const labelX = 8;
  const hCX = 78; // H-gate center x
  const blockW = 46;
  const gap = 18;
  const layerW = blockW + gap + blockW + 40; // cost + gap + mixer + gap to next layer
  const layerStart = hCX + 36;
  const endX = layerStart + layers * layerW + 6;
  const width = endX + 34;
  const height = bottom + 58;

  const gamma = (l: number) => angles[2 * l];
  const beta = (l: number) => angles[2 * l + 1];

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="min-w-[560px]"
          role="img"
          aria-label={`QAOA circuit with ${n} qubits and ${layers} layers`}
        >
          {/* Qubit lines + labels + |0> state */}
          {tickers.map((t, i) => {
            const y = top + i * rowH;
            return (
              <g key={t}>
                <text
                  x={labelX}
                  y={y + 4}
                  className="fill-white"
                  fontSize={13}
                  fontWeight={700}
                >
                  {t}
                </text>
                <text
                  x={labelX + 34}
                  y={y + 4}
                  fill="#8E8E93"
                  fontSize={12}
                  fontFamily="monospace"
                >
                  |0⟩
                </text>
                <line
                  x1={hCX + 16}
                  x2={endX}
                  y1={y}
                  y2={y}
                  stroke="#3A3A3C"
                  strokeWidth={1.5}
                />
                {/* Hadamard gate */}
                <rect
                  x={hCX - 11}
                  y={y - 11}
                  width={22}
                  height={22}
                  rx={4}
                  fill="#1C1C1E"
                  stroke="#8E8E93"
                  strokeWidth={1}
                />
                <text
                  x={hCX}
                  y={y + 4}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={12}
                  fontWeight={700}
                >
                  H
                </text>
                {/* Measurement gate */}
                <rect
                  x={endX + 6}
                  y={y - 11}
                  width={22}
                  height={22}
                  rx={4}
                  fill="#1C1C1E"
                  stroke="#00C805"
                  strokeWidth={1}
                />
                <text
                  x={endX + 17}
                  y={y + 4}
                  textAnchor="middle"
                  fill="#00C805"
                  fontSize={12}
                  fontWeight={700}
                >
                  M
                </text>
              </g>
            );
          })}

          {/* QAOA layers */}
          {Array.from({ length: layers }, (_, l) => {
            const costX = layerStart + l * layerW;
            const mixX = costX + blockW + gap;
            const midCost = costX + blockW / 2;
            const midMix = mixX + blockW / 2;
            const midY = top + ((n - 1) * rowH) / 2;
            return (
              <g key={l}>
                <text
                  x={costX + (blockW + gap + blockW) / 2}
                  y={16}
                  textAnchor="middle"
                  fill="#8E8E93"
                  fontSize={12}
                  fontWeight={700}
                >
                  Layer {l + 1}
                </text>
                {/* Cost block U(C, γ) */}
                <rect
                  x={costX}
                  y={top - 18}
                  width={blockW}
                  height={bottom - top + 36}
                  rx={8}
                  fill="rgba(0,200,5,0.10)"
                  stroke="#00C805"
                  strokeWidth={1.5}
                />
                <text
                  x={midCost}
                  y={midY}
                  textAnchor="middle"
                  fill="#00C805"
                  fontSize={13}
                  fontWeight={700}
                  transform={`rotate(-90 ${midCost} ${midY})`}
                >
                  U(C, γ{SUB[l]})
                </text>
                <text
                  x={midCost}
                  y={bottom + 34}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={12}
                  fontFamily="monospace"
                >
                  γ{SUB[l]} = {gamma(l).toFixed(2)}
                </text>
                {/* Mixer block U(B, β) */}
                <rect
                  x={mixX}
                  y={top - 18}
                  width={blockW}
                  height={bottom - top + 36}
                  rx={8}
                  fill="rgba(142,142,147,0.10)"
                  stroke="#8E8E93"
                  strokeWidth={1.5}
                />
                <text
                  x={midMix}
                  y={midY}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={13}
                  fontWeight={700}
                  transform={`rotate(-90 ${midMix} ${midY})`}
                >
                  U(B, β{SUB[l]})
                </text>
                <text
                  x={midMix}
                  y={bottom + 34}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={12}
                  fontFamily="monospace"
                >
                  β{SUB[l]} = {beta(l).toFixed(2)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
        Schematic of the circuit the simulator ran: each qubit starts in |0⟩,
        H puts it in superposition, then each layer applies the cost unitary
        (which encodes the puzzle) and the mixer unitary (which explores new
        mixes). After {layers} layers the qubits are measured — the readout is
        a spread of likely mixes, not one answer.
      </p>
    </div>
  );
}

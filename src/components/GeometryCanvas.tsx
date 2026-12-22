import React from 'react';
import { DiagramSpec } from '../types/geometry';

interface GeometryCanvasProps {
  diagram: DiagramSpec;
  showGrid?: boolean;
  showUnitOverlay?: boolean;
  visualHintLevel?: number; // 0 = clean, 1 = visual aid, 2 = full solution overlay
  compact?: boolean;
  className?: string;
}

const STROKE_MAIN = '#1e3a8a'; // Deep blueprint cobalt
const FILL_MAIN = 'rgba(37, 99, 235, 0.10)';
const ACCENT_HINT = '#059669'; // Emerald for visual aids
const ACCENT_UNKNOWN = '#d97706'; // Amber for unknown quantities
const LABEL_COLOR = '#0f172a';

function LabelTag({
  x,
  y,
  text,
  accent = false,
  muted = false,
  fontSize = 14,
}: {
  x: number;
  y: number;
  text: string;
  accent?: boolean;
  muted?: boolean;
  fontSize?: number;
}) {
  const padX = 6;
  const charW = fontSize * 0.62;
  const boxW = Math.max(26, text.length * charW + padX * 2);
  const boxH = fontSize + 8;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-boxW / 2}
        y={-boxH / 2}
        width={boxW}
        height={boxH}
        rx={4}
        fill={accent ? '#fef3c7' : '#ffffff'}
        fillOpacity={0.94}
        stroke={accent ? '#f59e0b' : '#e2e8f0'}
        strokeWidth={1}
      />
      <text
        x={0}
        y={1}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="IBM Plex Mono, monospace"
        fontSize={fontSize}
        fontWeight={accent ? 600 : 500}
        fill={accent ? '#b45309' : muted ? '#64748b' : LABEL_COLOR}
      >
        {text}
      </text>
    </g>
  );
}

function RightAngleMarker({
  x,
  y,
  dx,
  dy,
  size = 12,
}: {
  x: number;
  y: number;
  dx: number; // unit direction along leg 1 (+1 or -1, 0)
  dy: number; // unit direction along leg 2 (+1 or -1, 0)
  size?: number;
}) {
  const p1x = x + dx * size;
  const p1y = y;
  const p2x = x + dx * size;
  const p2y = y + dy * size;
  const p3x = x;
  const p3y = y + dy * size;
  return (
    <path
      d={`M ${p1x} ${p1y} L ${p2x} ${p2y} L ${p3x} ${p3y}`}
      fill="none"
      stroke="#475569"
      strokeWidth={1.6}
    />
  );
}

function renderRectangle(
  d: Extract<DiagramSpec, { kind: 'rectangle' }>,
  showUnitOverlay: boolean,
  visualHintLevel: number
) {
  const maxW = 280;
  const maxH = 185;
  const scale = Math.min(maxW / d.width, maxH / d.height);
  const drawW = d.width * scale;
  const drawH = d.height * scale;
  const x0 = (480 - drawW) / 2;
  const y0 = (320 - drawH) / 2;

  const drawGrid = (d.showGridUnits || showUnitOverlay) && d.width <= 16 && d.height <= 14;
  const showPerimeterAid = d.highlightMode === 'perimeter' && visualHintLevel >= 1;
  const showSymmetryAid = d.highlightMode === 'symmetry' && visualHintLevel >= 1;

  return (
    <g>
      <rect
        x={x0}
        y={y0}
        width={drawW}
        height={drawH}
        fill={FILL_MAIN}
        stroke={showPerimeterAid ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={showPerimeterAid ? 3.5 : 2.5}
      />

      {/* Unit square grid overlay */}
      {drawGrid && (
        <g stroke="#2563eb" strokeOpacity={0.28} strokeWidth={1}>
          {Array.from({ length: d.width - 1 }, (_, i) => {
            const gx = x0 + (i + 1) * scale;
            return <line key={`v-${i}`} x1={gx} y1={y0} x2={gx} y2={y0 + drawH} />;
          })}
          {Array.from({ length: d.height - 1 }, (_, i) => {
            const gy = y0 + (i + 1) * scale;
            return <line key={`h-${i}`} x1={x0} y1={gy} x2={x0 + drawW} y2={gy} />;
          })}
        </g>
      )}

      {/* Right angle markers in corners */}
      <RightAngleMarker x={x0} y={y0 + drawH} dx={1} dy={-1} size={11} />
      <RightAngleMarker x={x0 + drawW} y={y0 + drawH} dx={-1} dy={-1} size={11} />

      {/* Symmetry visual hint */}
      {showSymmetryAid && (
        <g stroke={ACCENT_HINT} strokeWidth={2} strokeDasharray="6 5">
          {/* Vertical */}
          <line x1={x0 + drawW / 2} y1={y0 - 24} x2={x0 + drawW / 2} y2={y0 + drawH + 24} />
          {/* Horizontal */}
          <line x1={x0 - 24} y1={y0 + drawH / 2} x2={x0 + drawW + 24} y2={y0 + drawH / 2} />
          {/* Diagonals only for square */}
          {d.isSquare && (
            <>
              <line x1={x0 - 16} y1={y0 - 16} x2={x0 + drawW + 16} y2={y0 + drawH + 16} />
              <line x1={x0 + drawW + 16} y1={y0 - 16} x2={x0 - 16} y2={y0 + drawH + 16} />
            </>
          )}
        </g>
      )}

      {/* Square tick marks when square */}
      {d.isSquare && !showSymmetryAid && (
        <g stroke={STROKE_MAIN} strokeWidth={2}>
          <line x1={x0 + drawW / 2} y1={y0 - 5} x2={x0 + drawW / 2} y2={y0 + 5} />
          <line x1={x0 + drawW / 2} y1={y0 + drawH - 5} x2={x0 + drawW / 2} y2={y0 + drawH + 5} />
          <line x1={x0 - 5} y1={y0 + drawH / 2} x2={x0 + 5} y2={y0 + drawH / 2} />
          <line x1={x0 + drawW - 5} y1={y0 + drawH / 2} x2={x0 + drawW + 5} y2={y0 + drawH / 2} />
        </g>
      )}

      {/* Labels */}
      {d.highlightMode !== 'symmetry' && (
        <>
          <LabelTag
            x={x0 + drawW / 2}
            y={y0 + drawH + 24}
            text={d.unknownSide === 'width' ? 'l = ?' : `${d.width} ${d.unit}`}
            accent={d.unknownSide === 'width'}
          />
          {!d.isSquare && (
            <LabelTag
              x={x0 + drawW + 38}
              y={y0 + drawH / 2}
              text={d.unknownSide === 'height' ? 'w = ?' : `${d.height} ${d.unit}`}
              accent={d.unknownSide === 'height'}
            />
          )}
          {/* Show opposite side labels on perimeter visual hint */}
          {showPerimeterAid && (
            <>
              <LabelTag x={x0 + drawW / 2} y={y0 - 22} text={`${d.width} ${d.unit}`} muted />
              <LabelTag
                x={x0 - 38}
                y={y0 + drawH / 2}
                text={d.unknownSide === 'height' ? 'w = ?' : `${d.height} ${d.unit}`}
                accent={d.unknownSide === 'height'}
                muted={d.unknownSide !== 'height'}
              />
              {d.isSquare && (
                <LabelTag x={x0 + drawW + 38} y={y0 + drawH / 2} text={`${d.height} ${d.unit}`} muted />
              )}
            </>
          )}
        </>
      )}
    </g>
  );
}

function renderTriangle(
  d: Extract<DiagramSpec, { kind: 'triangle' }>,
  visualHintLevel: number
) {
  let ax = 120;
  let ay = 248;
  let bx = 360;
  let by = 248;
  let cx = 240;
  let cy = 68;
  let footX = cx;

  if (d.variant === 'right') {
    const scale = Math.min(250 / d.base, 185 / (d.height || d.sideA));
    const bw = d.base * scale;
    const bh = (d.height || d.sideA) * scale;
    ax = (480 - bw) / 2;
    ay = (320 + bh) / 2 + 6;
    bx = ax + bw;
    by = ay;
    cx = ax;
    cy = ay - bh;
    footX = ax;
  } else if (d.variant === 'altitude') {
    const h = d.height || 8;
    const scale = Math.min(270 / d.base, 185 / h);
    const bw = d.base * scale;
    const bh = h * scale;
    ax = (480 - bw) / 2;
    ay = (320 + bh) / 2 + 8;
    bx = ax + bw;
    by = ay;
    cx = ax + bw * 0.36;
    cy = ay - bh;
    footX = cx;
  } else if (d.variant === 'equilateral') {
    const sidePx = 210;
    const hPx = (Math.sqrt(3) / 2) * sidePx;
    ax = 240 - sidePx / 2;
    bx = 240 + sidePx / 2;
    ay = by = 160 + hPx / 2 + 8;
    cx = 240;
    cy = ay - hPx;
  } else if (d.variant === 'isosceles') {
    const basePx = 190;
    const hPx = 185;
    ax = 240 - basePx / 2;
    bx = 240 + basePx / 2;
    ay = by = 252;
    cx = 240;
    cy = ay - hPx;
  } else if (d.highlightMode === 'angles' && d.angles) {
    // Draw triangle proportional to its 3 interior angles
    const [angA, angB] = d.angles;
    const radA = (angA * Math.PI) / 180;
    const radB = (angB * Math.PI) / 180;
    const rawBase = 1;
    const tanA = Math.tan(radA);
    const tanB = Math.tan(radB);
    const rawX = tanB / (tanA + tanB);
    const rawH = rawX * tanA;
    const scale = Math.min(280 / rawBase, 180 / Math.max(0.35, rawH));
    const bw = rawBase * scale;
    const bh = rawH * scale;
    ax = (480 - bw) / 2;
    bx = ax + bw;
    ay = by = (320 + bh) / 2 + 8;
    cx = ax + rawX * scale;
    cy = ay - bh;
  } else {
    // Scalene triangle with law of cosines
    const a = d.sideA;
    const b = d.sideB;
    const c = d.sideC;
    const cosA = Math.max(-0.92, Math.min(0.92, (c * c + a * a - b * b) / (2 * c * a)));
    const sinA = Math.sqrt(Math.max(0.08, 1 - cosA * cosA));
    const rawX = a * cosA;
    const rawY = a * sinA;
    const minX = Math.min(0, rawX);
    const maxX = Math.max(c, rawX);
    const scale = Math.min(265 / (maxX - minX), 180 / rawY);
    const offsetX = (480 - (maxX - minX) * scale) / 2 - minX * scale;
    const baseY = (320 + rawY * scale) / 2 + 8;
    ax = offsetX;
    ay = baseY;
    bx = offsetX + c * scale;
    by = baseY;
    cx = offsetX + rawX * scale;
    cy = baseY - rawY * scale;
  }

  const showEnclosingRect =
    d.highlightMode === 'area' && visualHintLevel >= 1 && (d.variant === 'right' || d.variant === 'altitude');

  return (
    <g>
      {/* Visual hint: dashed enclosing rectangle proving Area = 1/2 b*h */}
      {showEnclosingRect && (
        <rect
          x={ax}
          y={cy}
          width={bx - ax}
          height={ay - cy}
          fill="rgba(5, 150, 105, 0.06)"
          stroke={ACCENT_HINT}
          strokeWidth={1.6}
          strokeDasharray="6 4"
        />
      )}

      {/* Main triangle */}
      <polygon
        points={`${ax},${ay} ${bx},${by} ${cx},${cy}`}
        fill={FILL_MAIN}
        stroke={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? 3.5 : 2.5}
        strokeLinejoin="round"
      />

      {/* Right angle corner */}
      {d.variant === 'right' && <RightAngleMarker x={ax} y={ay} dx={1} dy={-1} size={13} />}

      {/* Perpendicular altitude */}
      {d.showAltitude && (
        <g>
          <line
            x1={cx}
            y1={cy}
            x2={footX}
            y2={ay}
            stroke={ACCENT_HINT}
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <RightAngleMarker x={footX} y={ay} dx={1} dy={-1} size={11} />
          <LabelTag x={footX + 34} y={(cy + ay) / 2} text={`${d.height} ${d.unit}`} />
        </g>
      )}

      {/* Side labels */}
      {d.highlightMode === 'area' && d.variant === 'right' && (
        <>
          <LabelTag x={(ax + bx) / 2} y={ay + 24} text={`${d.base} ${d.unit}`} />
          <LabelTag x={ax - 38} y={(ay + cy) / 2} text={`${d.height} ${d.unit}`} />
        </>
      )}

      {d.highlightMode === 'area' && d.variant === 'altitude' && (
        <LabelTag x={(ax + bx) / 2} y={ay + 24} text={`${d.base} ${d.unit}`} />
      )}

      {(d.highlightMode === 'perimeter' || d.highlightMode === 'classify') && (
        <>
          <LabelTag x={(ax + bx) / 2} y={ay + 24} text={`${d.sideC} ${d.unit}`} />
          <LabelTag x={(ax + cx) / 2 - 30} y={(ay + cy) / 2 - 4} text={`${d.sideA} ${d.unit}`} />
          <LabelTag x={(bx + cx) / 2 + 30} y={(by + cy) / 2 - 4} text={`${d.sideB} ${d.unit}`} />
        </>
      )}

      {/* Interior angle labels */}
      {d.highlightMode === 'angles' && d.angles && (
        <>
          {[
            { vx: ax, vy: ay, ox: 26, oy: -16, idx: 0 },
            { vx: bx, vy: by, ox: -26, oy: -16, idx: 1 },
            { vx: cx, vy: cy, ox: 0, oy: 28, idx: 2 },
          ].map(({ vx, vy, ox, oy, idx }) => {
            const isUnknown = d.unknownAngleIndex === idx;
            const txt = isUnknown ? 'x°' : `${d.angles![idx]}°`;
            return (
              <g key={idx}>
                <circle
                  cx={vx}
                  cy={vy}
                  r={4}
                  fill={isUnknown ? ACCENT_UNKNOWN : STROKE_MAIN}
                />
                <LabelTag
                  x={vx + ox}
                  y={vy + oy}
                  text={txt}
                  accent={isUnknown}
                  fontSize={13}
                />
              </g>
            );
          })}
        </>
      )}
    </g>
  );
}

function renderRegularPolygon(
  d: Extract<DiagramSpec, { kind: 'regularPolygon' }>,
  visualHintLevel: number
) {
  const cx = 240;
  const cy = 158;
  const r = 104;
  const startAngle = d.sides === 4 ? -Math.PI / 4 : -Math.PI / 2;

  const pts = Array.from({ length: d.sides }, (_, i) => {
    const angle = startAngle + (i * 2 * Math.PI) / d.sides;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  });

  const pointsAttr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const showSym = d.highlightMode === 'symmetry' && visualHintLevel >= 1;
  const showDiags = d.highlightMode === 'properties' && visualHintLevel >= 1 && d.sides >= 4;

  // Label along bottom-most or first edge
  const p0 = pts[0];
  const p1 = pts[1];
  const midX = (p0.x + p1.x) / 2;
  const midY = (p0.y + p1.y) / 2;
  const dirX = midX - cx;
  const dirY = midY - cy;
  const len = Math.hypot(dirX, dirY) || 1;
  const labelX = midX + (dirX / len) * 28;
  const labelY = midY + (dirY / len) * 24;

  return (
    <g>
      <polygon
        points={pointsAttr}
        fill={FILL_MAIN}
        stroke={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? 3.5 : 2.5}
        strokeLinejoin="round"
      />

      {/* Vertex dots */}
      {pts.map((p, idx) => (
        <circle key={idx} cx={p.x} cy={p.y} r={3.5} fill={STROKE_MAIN} />
      ))}

      {/* Symmetry lines visual hint */}
      {showSym && (
        <g stroke={ACCENT_HINT} strokeWidth={1.6} strokeDasharray="5 4">
          {Array.from({ length: d.sides }, (_, i) => {
            const angle = startAngle + (i * Math.PI) / d.sides;
            const ext = r + 22;
            return (
              <line
                key={i}
                x1={cx - ext * Math.cos(angle)}
                y1={cy - ext * Math.sin(angle)}
                x2={cx + ext * Math.cos(angle)}
                y2={cy + ext * Math.sin(angle)}
              />
            );
          })}
        </g>
      )}

      {/* Triangulation diagonals visual hint for polygon angle sum */}
      {showDiags && (
        <g stroke={ACCENT_HINT} strokeWidth={1.8} strokeDasharray="6 4">
          {pts.slice(2, d.sides - 1).map((p, i) => (
            <line key={i} x1={pts[0].x} y1={pts[0].y} x2={p.x} y2={p.y} />
          ))}
        </g>
      )}

      {/* Side length label */}
      {d.showSideLength && (
        <LabelTag x={labelX} y={labelY} text={`${d.sideLength} ${d.unit}`} />
      )}
    </g>
  );
}

function renderParallelogram(
  d: Extract<DiagramSpec, { kind: 'parallelogram' }>,
  visualHintLevel: number
) {
  const shift = Math.max(2, Math.sqrt(Math.max(1, d.slant * d.slant - d.height * d.height)));
  const totalW = d.base + shift;
  const scale = Math.min(310 / totalW, 170 / d.height);
  const bPx = d.base * scale;
  const hPx = d.height * scale;
  const sPx = shift * scale;

  const x0 = (480 - (bPx + sPx)) / 2;
  const yBottom = (320 + hPx) / 2 + 8;
  const yTop = yBottom - hPx;

  const pBL = { x: x0, y: yBottom };
  const pBR = { x: x0 + bPx, y: yBottom };
  const pTR = { x: x0 + bPx + sPx, y: yTop };
  const pTL = { x: x0 + sPx, y: yTop };

  const showSliceAid = d.highlightMode === 'area' && visualHintLevel >= 1;
  const showPerimAid = d.highlightMode === 'perimeter' && visualHintLevel >= 1;

  return (
    <g>
      {/* Visual hint for area: show translated triangle forming a rectangle */}
      {showSliceAid && (
        <polygon
          points={`${pBR.x},${pBR.y} ${pTR.x},${pBR.y} ${pTR.x},${pTR.y}`}
          fill="rgba(5, 150, 105, 0.14)"
          stroke={ACCENT_HINT}
          strokeWidth={1.6}
          strokeDasharray="5 4"
        />
      )}

      <polygon
        points={`${pBL.x},${pBL.y} ${pBR.x},${pBR.y} ${pTR.x},${pTR.y} ${pTL.x},${pTL.y}`}
        fill={FILL_MAIN}
        stroke={showPerimAid ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={showPerimAid ? 3.5 : 2.5}
        strokeLinejoin="round"
      />

      {/* Perpendicular height dashed line */}
      <line
        x1={pTL.x}
        y1={pTL.y}
        x2={pTL.x}
        y2={yBottom}
        stroke={d.highlightMode === 'area' ? ACCENT_HINT : '#64748b'}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <RightAngleMarker x={pTL.x} y={yBottom} dx={1} dy={-1} size={11} />

      <LabelTag x={(pBL.x + pBR.x) / 2} y={yBottom + 24} text={`${d.base} ${d.unit}`} />
      <LabelTag
        x={pTL.x + 34}
        y={(yTop + yBottom) / 2}
        text={`${d.height} ${d.unit}`}
        muted={d.highlightMode === 'perimeter'}
      />
      <LabelTag
        x={(pBR.x + pTR.x) / 2 + 34}
        y={(yTop + yBottom) / 2}
        text={`${d.slant} ${d.unit}`}
        muted={d.highlightMode === 'area'}
      />
    </g>
  );
}

function renderTrapezoid(
  d: Extract<DiagramSpec, { kind: 'trapezoid' }>,
  visualHintLevel: number
) {
  const scale = Math.min(300 / d.bottomBase, 165 / d.height);
  const b1 = d.topBase * scale;
  const b2 = d.bottomBase * scale;
  const h = d.height * scale;

  const xBL = (480 - b2) / 2;
  const xBR = xBL + b2;
  const xTL = (480 - b1) / 2;
  const xTR = xTL + b1;
  const yB = (320 + h) / 2 + 8;
  const yT = yB - h;

  return (
    <g>
      <polygon
        points={`${xBL},${yB} ${xBR},${yB} ${xTR},${yT} ${xTL},${yT}`}
        fill={FILL_MAIN}
        stroke={STROKE_MAIN}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />

      {/* Height altitude */}
      <line
        x1={xTL}
        y1={yT}
        x2={xTL}
        y2={yB}
        stroke={ACCENT_HINT}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <RightAngleMarker x={xTL} y={yB} dx={1} dy={-1} size={11} />

      {/* Midsegment visual aid */}
      {visualHintLevel >= 1 && (
        <line
          x1={(xBL + xTL) / 2}
          y1={(yT + yB) / 2}
          x2={(xBR + xTR) / 2}
          y2={(yT + yB) / 2}
          stroke={ACCENT_HINT}
          strokeWidth={1.6}
          strokeDasharray="4 4"
        />
      )}

      <LabelTag x={240} y={yT - 22} text={`${d.topBase} ${d.unit}`} />
      <LabelTag x={240} y={yB + 24} text={`${d.bottomBase} ${d.unit}`} />
      <LabelTag x={xTL + 34} y={(yT + yB) / 2} text={`${d.height} ${d.unit}`} />
    </g>
  );
}

function renderLShape(
  d: Extract<DiagramSpec, { kind: 'lShape' }>,
  visualHintLevel: number
) {
  const scale = Math.min(280 / d.totalW, 190 / d.totalH);
  const wPx = d.totalW * scale;
  const hPx = d.totalH * scale;
  const topWPx = (d.totalW - d.cutW) * scale;
  const cutHPx = d.cutH * scale;

  const x0 = (480 - wPx) / 2;
  const y0 = (320 - hPx) / 2 + 4;

  // L-shape with top-right corner cut out
  const pts = [
    [x0, y0],
    [x0 + topWPx, y0],
    [x0 + topWPx, y0 + cutHPx],
    [x0 + wPx, y0 + cutHPx],
    [x0 + wPx, y0 + hPx],
    [x0, y0 + hPx],
  ];
  const pointsAttr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <g>
      {/* Visual hint: enclosing dashed corner */}
      {visualHintLevel >= 1 && (
        <g>
          <path
            d={`M ${x0 + topWPx} ${y0} L ${x0 + wPx} ${y0} L ${x0 + wPx} ${y0 + cutHPx}`}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          {d.highlightMode === 'area' && (
            <line
              x1={x0}
              y1={y0 + cutHPx}
              x2={x0 + topWPx}
              y2={y0 + cutHPx}
              stroke={ACCENT_HINT}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
        </g>
      )}

      <polygon
        points={pointsAttr}
        fill={FILL_MAIN}
        stroke={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={d.highlightMode === 'perimeter' && visualHintLevel >= 1 ? 3.2 : 2.5}
        strokeLinejoin="round"
      />

      <RightAngleMarker x={x0} y={y0 + hPx} dx={1} dy={-1} size={10} />
      <RightAngleMarker x={x0 + wPx} y={y0 + hPx} dx={-1} dy={-1} size={10} />

      {/* Outer dimensions */}
      <LabelTag x={x0 + wPx / 2} y={y0 + hPx + 24} text={`${d.totalW} ${d.unit}`} />
      <LabelTag x={x0 - 38} y={y0 + hPx / 2} text={`${d.totalH} ${d.unit}`} />
      <LabelTag x={x0 + topWPx / 2} y={y0 - 22} text={`${d.totalW - d.cutW} ${d.unit}`} />
      <LabelTag
        x={x0 + wPx + 38}
        y={y0 + cutHPx + (hPx - cutHPx) / 2}
        text={`${d.totalH - d.cutH} ${d.unit}`}
      />

      {/* Reveal inner step dimensions on hint */}
      {visualHintLevel >= 1 && (
        <>
          <LabelTag
            x={x0 + topWPx + (wPx - topWPx) / 2}
            y={y0 + cutHPx - 18}
            text={`${d.cutW} ${d.unit}`}
            accent
            fontSize={12}
          />
          <LabelTag
            x={x0 + topWPx + 28}
            y={y0 + cutHPx / 2}
            text={`${d.cutH} ${d.unit}`}
            accent
            fontSize={12}
          />
        </>
      )}
    </g>
  );
}

function renderSingleAngle(
  d: Extract<DiagramSpec, { kind: 'singleAngle' }>,
  visualHintLevel: number
) {
  const vx = d.degrees >= 135 ? 240 : 165;
  const vy = 228;
  const rayLen = 165;
  const rad = (d.degrees * Math.PI) / 180;
  const x2 = vx + rayLen * Math.cos(rad);
  const y2 = vy - rayLen * Math.sin(rad);
  const arcR = 48;
  const ax2 = vx + arcR * Math.cos(rad);
  const ay2 = vy - arcR * Math.sin(rad);

  return (
    <g>
      {/* Visual hint: 90° reference line */}
      {visualHintLevel >= 1 && d.degrees !== 90 && (
        <g>
          <line
            x1={vx}
            y1={vy}
            x2={vx}
            y2={vy - 135}
            stroke={ACCENT_HINT}
            strokeWidth={1.6}
            strokeDasharray="6 4"
          />
          <text
            x={vx + 8}
            y={vy - 122}
            fontFamily="IBM Plex Mono, monospace"
            fontSize={11}
            fill={ACCENT_HINT}
          >
            90° ref
          </text>
        </g>
      )}

      {/* Angle wedge fill */}
      {d.degrees === 90 ? (
        <rect
          x={vx}
          y={vy - 26}
          width={26}
          height={26}
          fill={FILL_MAIN}
          stroke={STROKE_MAIN}
          strokeWidth={1.8}
        />
      ) : (
        <path
          d={`M ${vx} ${vy} L ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 0 0 ${ax2} ${ay2} Z`}
          fill={FILL_MAIN}
          stroke={STROKE_MAIN}
          strokeWidth={1.6}
        />
      )}

      {/* Base ray */}
      <line x1={vx} y1={vy} x2={vx + rayLen} y2={vy} stroke={STROKE_MAIN} strokeWidth={3} strokeLinecap="round" />
      {/* Second ray */}
      <line x1={vx} y1={vy} x2={x2} y2={y2} stroke={STROKE_MAIN} strokeWidth={3} strokeLinecap="round" />

      {/* Vertex */}
      <circle cx={vx} cy={vy} r={5} fill={STROKE_MAIN} />

      {/* Degree label */}
      <LabelTag
        x={vx + (arcR + 30) * Math.cos(rad / 2)}
        y={vy - (arcR + 30) * Math.sin(rad / 2)}
        text={`${d.degrees}°`}
      />
    </g>
  );
}

function renderAnglePair(
  d: Extract<DiagramSpec, { kind: 'anglePair' }>,
  visualHintLevel: number
) {
  const vx = d.mode === 'complementary' ? 165 : 240;
  const vy = 232;
  const rayLen = 165;
  const knownRad = (d.knownAngle * Math.PI) / 180;
  const midX = vx + rayLen * Math.cos(knownRad);
  const midY = vy - rayLen * Math.sin(knownRad);
  const arcR = 54;
  const mArcX = vx + arcR * Math.cos(knownRad);
  const mArcY = vy - arcR * Math.sin(knownRad);
  const totalRad = d.mode === 'complementary' ? Math.PI / 2 : Math.PI;

  return (
    <g>
      {/* Known angle arc */}
      <path
        d={`M ${vx} ${vy} L ${vx + arcR} ${vy} A ${arcR} ${arcR} 0 0 0 ${mArcX} ${mArcY} Z`}
        fill={FILL_MAIN}
        stroke={STROKE_MAIN}
        strokeWidth={1.5}
      />

      {/* Unknown angle arc */}
      <path
        d={`M ${vx} ${vy} L ${mArcX} ${mArcY} A ${arcR} ${arcR} 0 0 0 ${
          vx + arcR * Math.cos(totalRad)
        } ${vy - arcR * Math.sin(totalRad)} Z`}
        fill="rgba(245, 158, 11, 0.16)"
        stroke={ACCENT_UNKNOWN}
        strokeWidth={1.5}
      />

      {/* Total right angle square for complementary */}
      {d.mode === 'complementary' && (
        <RightAngleMarker x={vx} y={vy} dx={1} dy={-1} size={18} />
      )}

      {/* Visual hint outer arc showing total 90 or 180 */}
      {visualHintLevel >= 1 && (
        <path
          d={`M ${vx + 84} ${vy} A 84 84 0 0 0 ${vx + 84 * Math.cos(totalRad)} ${
            vy - 84 * Math.sin(totalRad)
          }`}
          fill="none"
          stroke={ACCENT_HINT}
          strokeWidth={1.8}
          strokeDasharray="5 4"
        />
      )}

      {/* Outer rays */}
      <line x1={vx} y1={vy} x2={vx + rayLen} y2={vy} stroke={STROKE_MAIN} strokeWidth={3} strokeLinecap="round" />
      <line
        x1={vx}
        y1={vy}
        x2={vx + rayLen * Math.cos(totalRad)}
        y2={vy - rayLen * Math.sin(totalRad)}
        stroke={STROKE_MAIN}
        strokeWidth={3}
        strokeLinecap="round"
      />
      {/* Dividing ray */}
      <line x1={vx} y1={vy} x2={midX} y2={midY} stroke={STROKE_MAIN} strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={vx} cy={vy} r={5} fill={STROKE_MAIN} />

      {/* Labels */}
      <LabelTag
        x={vx + 82 * Math.cos(knownRad / 2)}
        y={vy - 82 * Math.sin(knownRad / 2)}
        text={`${d.knownAngle}°`}
      />
      <LabelTag
        x={vx + 82 * Math.cos((knownRad + totalRad) / 2)}
        y={vy - 82 * Math.sin((knownRad + totalRad) / 2)}
        text="x°"
        accent
      />
    </g>
  );
}

function renderCircle(
  d: Extract<DiagramSpec, { kind: 'circle' }>,
  visualHintLevel: number
) {
  const cx = 240;
  const cy = 160;
  const rPx = 104;
  const highlightRing = d.highlightMode === 'circumference' && visualHintLevel >= 1;

  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={rPx}
        fill={d.highlightMode === 'area' && visualHintLevel >= 1 ? 'rgba(5, 150, 105, 0.14)' : FILL_MAIN}
        stroke={highlightRing ? ACCENT_HINT : STROKE_MAIN}
        strokeWidth={highlightRing ? 4 : 2.5}
      />

      {d.showMeasure === 'radius' ? (
        <>
          <line x1={cx} y1={cy} x2={cx + rPx} y2={cy} stroke={STROKE_MAIN} strokeWidth={2.5} />
          {visualHintLevel >= 1 && d.highlightMode === 'diameter' && (
            <line
              x1={cx - rPx}
              y1={cy}
              x2={cx}
              y2={cy}
              stroke={ACCENT_HINT}
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          )}
          <circle cx={cx + rPx} cy={cy} r={4} fill={STROKE_MAIN} />
          <LabelTag x={cx + rPx / 2} y={cy - 22} text={`r = ${d.radius} ${d.unit}`} />
        </>
      ) : (
        <>
          <line x1={cx - rPx} y1={cy} x2={cx + rPx} y2={cy} stroke={STROKE_MAIN} strokeWidth={2.5} />
          <circle cx={cx - rPx} cy={cy} r={4} fill={STROKE_MAIN} />
          <circle cx={cx + rPx} cy={cy} r={4} fill={STROKE_MAIN} />
          <LabelTag x={cx} y={cy - 24} text={`d = ${d.radius * 2} ${d.unit}`} />
          {visualHintLevel >= 1 && d.highlightMode === 'radius' && (
            <line x1={cx} y1={cy} x2={cx + rPx} y2={cy} stroke={ACCENT_HINT} strokeWidth={3.5} />
          )}
        </>
      )}

      {/* Center point */}
      <circle cx={cx} cy={cy} r={4.5} fill="#0f172a" />
    </g>
  );
}

function renderPrism(
  d: Extract<DiagramSpec, { kind: 'prism' }>,
  showUnitOverlay: boolean,
  visualHintLevel: number
) {
  // Isometric-like cabinet projection
  const maxSpanX = d.length + d.width * 0.55;
  const maxSpanY = d.height + d.width * 0.4;
  const scale = Math.min(265 / maxSpanX, 175 / maxSpanY);

  const lPx = d.length * scale;
  const hPx = d.height * scale;
  const dx = d.width * scale * 0.55;
  const dy = -d.width * scale * 0.38;

  const totalW = lPx + dx;
  const totalH = hPx - dy;
  const x0 = (480 - totalW) / 2;
  const y0 = (320 + totalH) / 2 - 4; // Front bottom-left corner

  // 6 visible vertices
  const flb = { x: x0, y: y0 };
  const frb = { x: x0 + lPx, y: y0 };
  const frt = { x: x0 + lPx, y: y0 - hPx };
  const flt = { x: x0, y: y0 - hPx };
  const brb = { x: frb.x + dx, y: frb.y + dy };
  const brt = { x: frt.x + dx, y: frt.y + dy };
  const blt = { x: flt.x + dx, y: flt.y + dy };
  const blb = { x: flb.x + dx, y: flb.y + dy };

  const drawCubes =
    (d.showUnitCubes || showUnitOverlay) && d.length <= 8 && d.width <= 6 && d.height <= 6;

  return (
    <g>
      {/* Hidden back edges on hint */}
      {visualHintLevel >= 1 && (
        <g stroke="#94a3b8" strokeWidth={1.4} strokeDasharray="5 4">
          <line x1={flb.x} y1={flb.y} x2={blb.x} y2={blb.y} />
          <line x1={blb.x} y1={blb.y} x2={brb.x} y2={brb.y} />
          <line x1={blb.x} y1={blb.y} x2={blt.x} y2={blt.y} />
        </g>
      )}

      {/* Front face */}
      <polygon
        points={`${flb.x},${flb.y} ${frb.x},${frb.y} ${frt.x},${frt.y} ${flt.x},${flt.y}`}
        fill="rgba(37, 99, 235, 0.12)"
        stroke={STROKE_MAIN}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      {/* Top face */}
      <polygon
        points={`${flt.x},${flt.y} ${frt.x},${frt.y} ${brt.x},${brt.y} ${blt.x},${blt.y}`}
        fill="rgba(37, 99, 235, 0.06)"
        stroke={STROKE_MAIN}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      {/* Right face */}
      <polygon
        points={`${frb.x},${frb.y} ${brb.x},${brb.y} ${brt.x},${brt.y} ${frt.x},${frt.y}`}
        fill="rgba(37, 99, 235, 0.20)"
        stroke={STROKE_MAIN}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />

      {/* Unit cube grid lines */}
      {drawCubes && (
        <g stroke="#1e3a8a" strokeOpacity={0.35} strokeWidth={1}>
          {/* Front vertical & Top depth lines */}
          {Array.from({ length: d.length - 1 }, (_, i) => {
            const t = (i + 1) / d.length;
            const fx = flb.x + lPx * t;
            return (
              <g key={`l-${i}`}>
                <line x1={fx} y1={flb.y} x2={fx} y2={flt.y} />
                <line x1={fx} y1={flt.y} x2={fx + dx} y2={flt.y + dy} />
              </g>
            );
          })}
          {/* Front horizontal & Right horizontal lines */}
          {Array.from({ length: d.height - 1 }, (_, i) => {
            const t = (i + 1) / d.height;
            const fy = flb.y - hPx * t;
            return (
              <g key={`h-${i}`}>
                <line x1={flb.x} y1={fy} x2={frb.x} y2={fy} />
                <line x1={frb.x} y1={fy} x2={frb.x + dx} y2={fy + dy} />
              </g>
            );
          })}
          {/* Top width lines & Right vertical lines */}
          {Array.from({ length: d.width - 1 }, (_, i) => {
            const t = (i + 1) / d.width;
            const wx = dx * t;
            const wy = dy * t;
            return (
              <g key={`w-${i}`}>
                <line x1={flt.x + wx} y1={flt.y + wy} x2={frt.x + wx} y2={frt.y + wy} />
                <line x1={frb.x + wx} y1={frb.y + wy} x2={frt.x + wx} y2={frt.y + wy} />
              </g>
            );
          })}
        </g>
      )}

      {/* Dimension labels */}
      <LabelTag x={(flb.x + frb.x) / 2} y={flb.y + 24} text={`${d.length} ${d.unit}`} />
      <LabelTag x={(frb.x + brb.x) / 2 + 26} y={(frb.y + brb.y) / 2 + 16} text={`${d.width} ${d.unit}`} />
      <LabelTag x={flb.x - 36} y={(flb.y + flt.y) / 2} text={`${d.height} ${d.unit}`} />
    </g>
  );
}

export const GeometryCanvas: React.FC<GeometryCanvasProps> = ({
  diagram,
  showGrid = true,
  showUnitOverlay = false,
  visualHintLevel = 0,
  compact = false,
  className = '',
}) => {
  const gridId = React.useId();

  return (
    <svg
      viewBox="0 0 480 320"
      className={`w-full h-auto select-none ${compact ? 'max-h-[190px]' : 'max-h-[360px]'} ${className}`}
      role="img"
      aria-label={`Geometry diagram: ${diagram.kind}`}
    >
      {showGrid && (
        <>
          <defs>
            <pattern id={gridId} width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width="480" height="320" fill={`url(#${gridId})`} />
        </>
      )}

      {diagram.kind === 'rectangle' && renderRectangle(diagram, showUnitOverlay, visualHintLevel)}
      {diagram.kind === 'triangle' && renderTriangle(diagram, visualHintLevel)}
      {diagram.kind === 'regularPolygon' && renderRegularPolygon(diagram, visualHintLevel)}
      {diagram.kind === 'parallelogram' && renderParallelogram(diagram, visualHintLevel)}
      {diagram.kind === 'trapezoid' && renderTrapezoid(diagram, visualHintLevel)}
      {diagram.kind === 'lShape' && renderLShape(diagram, visualHintLevel)}
      {diagram.kind === 'singleAngle' && renderSingleAngle(diagram, visualHintLevel)}
      {diagram.kind === 'anglePair' && renderAnglePair(diagram, visualHintLevel)}
      {diagram.kind === 'circle' && renderCircle(diagram, visualHintLevel)}
      {diagram.kind === 'prism' && renderPrism(diagram, showUnitOverlay, visualHintLevel)}
    </svg>
  );
};

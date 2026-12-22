import React from 'react';
import { DiagramStylePreset, GeometrySvgScene } from '../types/svgScene';
import {
  buildArcPath,
  clampNum,
  computeRightAnglePath,
  computeTickMarkLines,
  getQuestionBandLayout,
  getStylePalette,
  sanitizeColor,
} from '../utils/svgSerializer';

interface SceneSvgRendererProps {
  scene: GeometrySvgScene;
  showGrid?: boolean;
  stylePreset?: DiagramStylePreset;
  className?: string;
}

export const SceneSvgRenderer: React.FC<SceneSvgRendererProps> = ({
  scene,
  showGrid = true,
  stylePreset = 'blueprint',
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const arrowId = `geo-arrow-${uid}`;
  const gridId = `geo-grid-${uid}`;
  const palette = getStylePalette(stylePreset);

  const width = clampNum(scene.width, 200, 1000, 520);
  const baseHeight = clampNum(scene.height, 150, 1000, 360);
  const qBand = getQuestionBandLayout(scene.question);
  const totalHeight = baseHeight + qBand.bandHeight;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${totalHeight}`}
      className={`w-full h-auto max-h-[460px] select-none ${className}`}
      role="img"
      aria-label={scene.title}
    >
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill={palette.stroke} />
        </marker>
        {showGrid && (
          <pattern id={gridId} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke={palette.grid} strokeWidth="0.75" />
          </pattern>
        )}
      </defs>

      <rect width={width} height={baseHeight} fill={palette.bg} />
      {showGrid && <rect width={width} height={baseHeight} fill={`url(#${gridId})`} />}

      {scene.elements.map((el, idx) => {
        if (el.type === 'polygon') {
          const pts = el.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          return (
            <polygon
              key={idx}
              points={pts}
              fill={sanitizeColor(el.fill, palette.fill)}
              stroke={sanitizeColor(el.stroke, palette.stroke)}
              strokeWidth={clampNum(el.strokeWidth ?? 2.4, 0.5, 8, 2.4)}
              strokeLinejoin="round"
              strokeDasharray={el.dashed ? '6 4' : undefined}
            />
          );
        }

        if (el.type === 'circle') {
          return (
            <circle
              key={idx}
              cx={el.cx}
              cy={el.cy}
              r={el.r}
              fill={sanitizeColor(el.fill, palette.fill)}
              stroke={sanitizeColor(el.stroke, palette.stroke)}
              strokeWidth={clampNum(el.strokeWidth ?? 2.4, 0.5, 8, 2.4)}
              strokeDasharray={el.dashed ? '6 4' : undefined}
            />
          );
        }

        if (el.type === 'arc') {
          const d = buildArcPath(
            el.cx,
            el.cy,
            el.r,
            el.startAngleDeg,
            el.endAngleDeg,
            el.sector
          );
          return (
            <path
              key={idx}
              d={d}
              fill={sanitizeColor(el.fill, el.sector ? palette.fill : 'none')}
              stroke={sanitizeColor(el.stroke, palette.stroke)}
              strokeWidth={clampNum(el.strokeWidth ?? 2, 0.5, 8, 2)}
            />
          );
        }

        if (el.type === 'line') {
          return (
            <line
              key={idx}
              x1={el.x1}
              y1={el.y1}
              x2={el.x2}
              y2={el.y2}
              stroke={sanitizeColor(el.stroke, palette.stroke)}
              strokeWidth={clampNum(el.strokeWidth ?? 2.2, 0.5, 8, 2.2)}
              strokeLinecap="round"
              strokeDasharray={el.dashed ? '6 4' : undefined}
              markerStart={el.arrowStart ? `url(#${arrowId})` : undefined}
              markerEnd={el.arrowEnd ? `url(#${arrowId})` : undefined}
            />
          );
        }

        if (el.type === 'rightAngle') {
          return (
            <path
              key={idx}
              d={computeRightAnglePath(el)}
              fill="none"
              stroke={sanitizeColor(el.stroke, '#475569')}
              strokeWidth={1.6}
            />
          );
        }

        if (el.type === 'tickMark') {
          const stroke = sanitizeColor(el.stroke, palette.stroke);
          return (
            <g key={idx}>
              {computeTickMarkLines(el).map((seg, si) => (
                <line
                  key={si}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={stroke}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                />
              ))}
            </g>
          );
        }

        if (el.type === 'point') {
          return (
            <g key={idx}>
              <circle
                cx={el.x}
                cy={el.y}
                r={3.8}
                fill={sanitizeColor(el.color, palette.pointFill)}
              />
              {el.label && (
                <text
                  x={el.x + (el.labelOffsetX ?? 0)}
                  y={el.y + (el.labelOffsetY ?? -15)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                  fontSize={14}
                  fontWeight={700}
                  fill="#0f172a"
                >
                  {el.label}
                </text>
              )}
            </g>
          );
        }

        if (el.type === 'label') {
          const fs = clampNum(el.fontSize ?? 13, 10, 22, 13);
          const charW = fs * 0.66;
          const boxW = Math.max(28, el.text.length * charW + 12);
          const boxH = fs + 8;
          return (
            <g key={idx} transform={`translate(${el.x}, ${el.y})`}>
              <rect
                x={-boxW / 2}
                y={-boxH / 2}
                width={boxW}
                height={boxH}
                rx={4}
                fill={el.accent ? palette.accentBg : '#ffffff'}
                fillOpacity={0.95}
                stroke={el.accent ? palette.accentBorder : '#e2e8f0'}
                strokeWidth={1}
              />
              <text
                x={0}
                y={1}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="IBM Plex Mono, monospace"
                fontSize={fs}
                fontWeight={el.accent ? 600 : 500}
                fill={el.accent ? palette.accent : '#0f172a'}
              >
                {el.text}
              </text>
            </g>
          );
        }

        return null;
      })}
      {qBand.lines.length > 0 && (
        <g>
          <rect
            x={0}
            y={baseHeight}
            width={width}
            height={qBand.bandHeight}
            fill={palette.bg === '#ffffff' ? '#f8fafc' : '#ffffff'}
          />
          <line
            x1={0}
            y1={baseHeight}
            x2={width}
            y2={baseHeight}
            stroke="#e2e8f0"
            strokeWidth={1}
          />
          {qBand.lines.map((lineText, idx) => {
            const y =
              qBand.lines.length === 1
                ? baseHeight + qBand.bandHeight / 2 + 1
                : baseHeight + 22 + idx * 19;
            return (
              <text
                key={idx}
                x={width / 2}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                fontSize={qBand.fontSize}
                fontWeight={600}
                fill="#0f172a"
              >
                {lineText}
              </text>
            );
          })}
        </g>
      )}
    </svg>
  );
};

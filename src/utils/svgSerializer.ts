import { DiagramStylePreset, GeometrySvgScene, SceneElement } from '../types/svgScene';

const SAFE_HEX = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_RGBA = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;

export function sanitizeColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (trimmed === 'none' || trimmed === 'transparent') return trimmed;
  if (SAFE_HEX.test(trimmed) || SAFE_RGBA.test(trimmed)) return trimmed;
  return fallback;
}

export function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getStylePalette(style: DiagramStylePreset) {
  if (style === 'textbook') {
    return {
      bg: '#ffffff',
      grid: '#e2e8f0',
      stroke: '#0f172a',
      fill: 'rgba(14, 165, 233, 0.11)',
      accent: '#b45309',
      accentBg: '#fef3c7',
      accentBorder: '#f59e0b',
      pointFill: '#0f172a',
    };
  }
  if (style === 'minimal') {
    return {
      bg: '#ffffff',
      grid: '#f1f5f9',
      stroke: '#1e293b',
      fill: 'rgba(15, 23, 42, 0.05)',
      accent: '#1d4ed8',
      accentBg: '#eff6ff',
      accentBorder: '#93c5fd',
      pointFill: '#1e293b',
    };
  }
  return {
    bg: '#f8fafc',
    grid: '#e2e8f0',
    stroke: '#1e3a8a',
    fill: 'rgba(37, 99, 235, 0.11)',
    accent: '#b45309',
    accentBg: '#fef3c7',
    accentBorder: '#f59e0b',
    pointFill: '#1e3a8a',
  };
}

export function buildArcPath(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
  sector?: boolean
): string {
  // Math standard: 0 deg is right (+x), positive angles go counterclockwise (up is +90 deg).
  // In SVG screen coordinates, y goes down, so y = cy - r * sin(rad).
  const startRad = (startAngleDeg * Math.PI) / 180;
  const endRad = (endAngleDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy - r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy - r * Math.sin(endRad);

  let sweepDeg = (endAngleDeg - startAngleDeg) % 360;
  if (sweepDeg <= 0) sweepDeg += 360;
  const largeArcFlag = sweepDeg > 180 ? 1 : 0;
  // Counterclockwise in standard math coords = sweep-flag 0 in SVG coords
  const sweepFlag = 0;

  if (sector) {
    return `M ${cx.toFixed(2)} ${cy.toFixed(2)} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArcFlag} ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  }
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArcFlag} ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function computeRightAnglePath(el: Extract<SceneElement, { type: 'rightAngle' }>): string {
  const s = clampNum(el.size ?? 12, 6, 28, 12);
  const len1 = Math.hypot(el.dx1, el.dy1) || 1;
  const len2 = Math.hypot(el.dx2, el.dy2) || 1;
  const ux1 = (el.dx1 / len1) * s;
  const uy1 = (el.dy1 / len1) * s;
  const ux2 = (el.dx2 / len2) * s;
  const uy2 = (el.dy2 / len2) * s;

  const p1x = el.vx + ux1;
  const p1y = el.vy + uy1;
  const p2x = el.vx + ux1 + ux2;
  const p2y = el.vy + uy1 + uy2;
  const p3x = el.vx + ux2;
  const p3y = el.vy + uy2;

  return `M ${p1x.toFixed(2)} ${p1y.toFixed(2)} L ${p2x.toFixed(2)} ${p2y.toFixed(2)} L ${p3x.toFixed(2)} ${p3y.toFixed(2)}`;
}

export function computeTickMarkLines(
  el: Extract<SceneElement, { type: 'tickMark' }>
): { x1: number; y1: number; x2: number; y2: number }[] {
  const mx = (el.x1 + el.x2) / 2;
  const my = (el.y1 + el.y2) / 2;
  const dx = el.x2 - el.x1;
  const dy = el.y2 - el.y1;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const nx = -ty;
  const ny = tx;
  const count = Math.max(1, Math.min(3, Math.round(el.count ?? 1)));
  const tickHalf = 6;
  const spacing = 5;

  const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * spacing;
    const cx = mx + tx * offset;
    const cy = my + ty * offset;
    lines.push({
      x1: cx - nx * tickHalf,
      y1: cy - ny * tickHalf,
      x2: cx + nx * tickHalf,
      y2: cy + ny * tickHalf,
    });
  }
  return lines;
}

export interface QuestionBandLayout {
  lines: string[];
  bandHeight: number;
  fontSize: number;
}

function visualUnits(str: string): number {
  let u = 0;
  for (const ch of str) {
    u += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1.75 : 1;
  }
  return u;
}

export function getQuestionBandLayout(question?: string): QuestionBandLayout {
  const clean = question?.trim();
  if (!clean) return { lines: [], bandHeight: 0, fontSize: 13 };

  const maxLineUnits = 58;
  if (visualUnits(clean) <= maxLineUnits) {
    return { lines: [clean], bandHeight: 44, fontSize: 13 };
  }

  // Split into 2 balanced lines at word boundary (or CJK char boundary)
  const totalUnits = visualUnits(clean);
  const target = Math.min(maxLineUnits, totalUnits / 2);
  let bestIdx = -1;
  let bestDiff = Infinity;
  let acc = 0;

  for (let i = 0; i < clean.length; i++) {
    acc += /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(clean[i]) ? 1.75 : 1;
    const isBoundary =
      clean[i] === ' ' ||
      /[\u4e00-\u9fff，。；？！]/.test(clean[i]);
    if (isBoundary && i > 4 && i < clean.length - 4) {
      const diff = Math.abs(acc - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = clean[i] === ' ' ? i : i + 1;
      }
    }
  }

  if (bestIdx === -1) {
    bestIdx = Math.floor(clean.length / 2);
  }

  const line1 = clean.slice(0, bestIdx).trim();
  let line2 = clean.slice(bestIdx).trim();
  if (visualUnits(line2) > maxLineUnits + 6) {
    while (line2.length > 8 && visualUnits(line2) > maxLineUnits + 2) {
      line2 = line2.slice(0, -1).trimEnd();
    }
    line2 = `${line2}…`;
  }

  return { lines: [line1, line2], bandHeight: 62, fontSize: 12.5 };
}

export function serializeSceneToSvg(
  scene: GeometrySvgScene,
  options: { showGrid: boolean; style: DiagramStylePreset }
): string {
  const palette = getStylePalette(options.style);
  const w = clampNum(scene.width, 200, 1000, 520);
  const baseH = clampNum(scene.height, 150, 1000, 360);
  const qBand = getQuestionBandLayout(scene.question);
  const totalH = baseH + qBand.bandHeight;
  const lines: string[] = [];

  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${totalH}" width="${w}" height="${totalH}" role="img" aria-label="${escapeXml(scene.title)}">`
  );
  lines.push(`  <defs>`);
  lines.push(
    `    <marker id="geo-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`
  );
  lines.push(`      <path d="M 0 1 L 10 5 L 0 9 z" fill="${palette.stroke}" />`);
  lines.push(`    </marker>`);
  if (options.showGrid) {
    lines.push(`    <pattern id="geo-grid" width="24" height="24" patternUnits="userSpaceOnUse">`);
    lines.push(`      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${palette.grid}" stroke-width="0.75" />`);
    lines.push(`    </pattern>`);
  }
  lines.push(`  </defs>`);
  lines.push(`  <rect width="${w}" height="${baseH}" fill="${palette.bg}" />`);
  if (options.showGrid) {
    lines.push(`  <rect width="${w}" height="${baseH}" fill="url(#geo-grid)" />`);
  }

  for (const el of scene.elements) {
    if (el.type === 'polygon') {
      const pts = el.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fill = sanitizeColor(el.fill, palette.fill);
      const stroke = sanitizeColor(el.stroke, palette.stroke);
      const sw = clampNum(el.strokeWidth ?? 2.4, 0.5, 8, 2.4);
      const dash = el.dashed ? ` stroke-dasharray="6 4"` : '';
      lines.push(
        `  <polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"${dash} />`
      );
    } else if (el.type === 'circle') {
      const fill = sanitizeColor(el.fill, palette.fill);
      const stroke = sanitizeColor(el.stroke, palette.stroke);
      const sw = clampNum(el.strokeWidth ?? 2.4, 0.5, 8, 2.4);
      const dash = el.dashed ? ` stroke-dasharray="6 4"` : '';
      lines.push(
        `  <circle cx="${el.cx.toFixed(1)}" cy="${el.cy.toFixed(1)}" r="${el.r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash} />`
      );
    } else if (el.type === 'arc') {
      const d = buildArcPath(el.cx, el.cy, el.r, el.startAngleDeg, el.endAngleDeg, el.sector);
      const fill = sanitizeColor(el.fill, el.sector ? palette.fill : 'none');
      const stroke = sanitizeColor(el.stroke, palette.stroke);
      const sw = clampNum(el.strokeWidth ?? 2, 0.5, 8, 2);
      lines.push(`  <path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`);
    } else if (el.type === 'line') {
      const stroke = sanitizeColor(el.stroke, palette.stroke);
      const sw = clampNum(el.strokeWidth ?? 2.2, 0.5, 8, 2.2);
      const dash = el.dashed ? ` stroke-dasharray="6 4"` : '';
      const mStart = el.arrowStart ? ` marker-start="url(#geo-arrow)"` : '';
      const mEnd = el.arrowEnd ? ` marker-end="url(#geo-arrow)"` : '';
      lines.push(
        `  <line x1="${el.x1.toFixed(1)}" y1="${el.y1.toFixed(1)}" x2="${el.x2.toFixed(1)}" y2="${el.y2.toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"${dash}${mStart}${mEnd} />`
      );
    } else if (el.type === 'rightAngle') {
      const d = computeRightAnglePath(el);
      const stroke = sanitizeColor(el.stroke, '#475569');
      lines.push(`  <path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.6" />`);
    } else if (el.type === 'tickMark') {
      const stroke = sanitizeColor(el.stroke, palette.stroke);
      for (const seg of computeTickMarkLines(el)) {
        lines.push(
          `  <line x1="${seg.x1.toFixed(1)}" y1="${seg.y1.toFixed(1)}" x2="${seg.x2.toFixed(1)}" y2="${seg.y2.toFixed(1)}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" />`
        );
      }
    } else if (el.type === 'point') {
      const color = sanitizeColor(el.color, palette.pointFill);
      lines.push(
        `  <circle cx="${el.x.toFixed(1)}" cy="${el.y.toFixed(1)}" r="3.8" fill="${color}" />`
      );
      if (el.label) {
        const lx = el.x + (el.labelOffsetX ?? 0);
        const ly = el.y + (el.labelOffsetY ?? -14);
        lines.push(
          `  <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="14" font-weight="700" fill="#0f172a">${escapeXml(el.label)}</text>`
        );
      }
    } else if (el.type === 'label') {
      const fs = clampNum(el.fontSize ?? 13, 10, 22, 13);
      const charW = fs * 0.66;
      const boxW = Math.max(28, el.text.length * charW + 12);
      const boxH = fs + 8;
      const bg = el.accent ? palette.accentBg : '#ffffff';
      const border = el.accent ? palette.accentBorder : '#e2e8f0';
      const txtColor = el.accent ? palette.accent : '#0f172a';
      lines.push(`  <g transform="translate(${el.x.toFixed(1)}, ${el.y.toFixed(1)})">`);
      lines.push(
        `    <rect x="${(-boxW / 2).toFixed(1)}" y="${(-boxH / 2).toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="4" fill="${bg}" fill-opacity="0.95" stroke="${border}" stroke-width="1" />`
      );
      lines.push(
        `    <text x="0" y="1" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="${fs}" font-weight="${el.accent ? 600 : 500}" fill="${txtColor}">${escapeXml(el.text)}</text>`
      );
      lines.push(`  </g>`);
    }
  }

  if (qBand.lines.length > 0) {
    const bandBg = palette.bg === '#ffffff' ? '#f8fafc' : '#ffffff';
    lines.push(`  <rect x="0" y="${baseH}" width="${w}" height="${qBand.bandHeight}" fill="${bandBg}" />`);
    lines.push(`  <line x1="0" y1="${baseH}" x2="${w}" y2="${baseH}" stroke="#e2e8f0" stroke-width="1" />`);
    qBand.lines.forEach((lineText, idx) => {
      const y =
        qBand.lines.length === 1
          ? baseH + qBand.bandHeight / 2 + 1
          : baseH + 22 + idx * 19;
      lines.push(
        `  <text x="${(w / 2).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="${qBand.fontSize}" font-weight="600" fill="#0f172a">${escapeXml(lineText)}</text>`
      );
    });
  }

  lines.push(`</svg>`);
  return lines.join('\n');
}

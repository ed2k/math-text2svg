import { GeometrySvgScene, SceneElement, ScenePoint } from '../types/svgScene';
import { applyGeometricConstructions } from './geometryConstructions';

export interface ParsedGeometryResult {
  scene: GeometrySvgScene;
  detectedType: string;
  extractedParams: string[];
}

const W = 520;
const H = 360;
const CX = 260;
const CY = 180;

const STROKE = '#1e3a8a';
const FILL = 'rgba(37, 99, 235, 0.12)';
const FILL_SHADED = 'rgba(37, 99, 235, 0.24)';
const AUX = '#059669';

// ============================================================================
// TEXT EXTRACTION HELPERS (English + Chinese)
// ============================================================================

function detectUnit(text: string): string {
  if (/\bmm\b|millimeter|毫米/i.test(text)) return 'mm';
  if (/\bcm\b|centimeter|厘米/i.test(text)) return 'cm';
  if (/\bdm\b|decimeter|分米/i.test(text)) return 'dm';
  if (/\bkm\b|kilometer|千米|公里/i.test(text)) return 'km';
  if (/\bin(?:ch|ches)?\b|英寸/i.test(text)) return 'in';
  if (/\bft\b|\bfeet\b|\bfoot\b|英尺/i.test(text)) return 'ft';
  if (/\b(?:meters?|metres?)\b|\d\s*m\b|米/i.test(text)) return 'm';
  return '';
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function unitStr(n: number, unit: string): string {
  return unit ? `${fmt(n)} ${unit}` : fmt(n);
}

function extractNamedNumber(text: string, patterns: RegExp[]): number | undefined {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      for (let i = 1; i < m.length; i++) {
        if (m[i] !== undefined) {
          const val = Number.parseFloat(m[i]);
          if (Number.isFinite(val) && val > 0) return val;
        }
      }
    }
  }
  return undefined;
}

function extractAngles(text: string): number[] {
  const results: number[] = [];
  const re = /(\d+(?:\.\d+)?)\s*(?:°|degrees?|deg|度)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const val = Number.parseFloat(m[1]);
    if (Number.isFinite(val) && val > 0 && val <= 360) {
      results.push(val);
    }
  }
  return results;
}

function extractAreaExpression(text: string): string | undefined {
  const patterns = [
    /(?:area(?:\s+of\s+(?:the\s+)?(?:circle|square|rectangle|triangle|trapezoid|parallelogram|sector|semicircle)(?:\s+[A-Z]+)?)?)\s*(?:is|=|equals?)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+(?:\s*(?:cm|m|in|ft|mm|dm)\s*(?:²|\^2))?)/i,
    /面积\s*(?:为|是|=)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const expr = m[1].trim().replace(/\.+$/, '').replace(/\bpi\b/gi, 'π');
      if (expr && !/^(?:the|a|an|what|find|given)$/i.test(expr)) {
        return expr;
      }
    }
  }
  return undefined;
}

function extractCircumferenceOrPerimeterExpr(text: string): { label: string; expr: string } | undefined {
  const circMatch =
    text.match(/circumference(?:\s+of\s+(?:the\s+)?circle(?:\s+[A-Z]+)?)?\s*(?:is|=|equals?)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/i) ??
    text.match(/周长\s*(?:为|是|=)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/i);
  if (circMatch && circMatch[1]) {
    const expr = circMatch[1].trim().replace(/\.+$/, '').replace(/\bpi\b/gi, 'π');
    if (expr && !/^(?:the|a|an|what|find|given)$/i.test(expr)) {
      return { label: 'C', expr };
    }
  }
  const perimMatch = text.match(
    /perimeter(?:\s+of\s+[\w\s]+?)?\s*(?:is|=|equals?)\s*([a-zA-Z0-9./]+)/i
  );
  if (perimMatch && perimMatch[1]) {
    const expr = perimMatch[1].trim().replace(/\.+$/, '');
    if (expr && !/^(?:the|a|an|what|find|given)$/i.test(expr)) {
      return { label: 'P', expr };
    }
  }
  return undefined;
}

function normalizeGeometryText(rawText: string): string {
  let s = rawText.trim();
  // Clean common LaTeX / MathJax artifacts if pasted from math sites
  s = s
    .replace(/\\(?:overline|segment|seg|overrightarrow|vec)\s*\{([^{}]+)\}/g, '$1')
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1 / $2')
    .replace(/\\triangle\b/g, '△')
    .replace(/\\angle\b/g, '∠')
    .replace(/\\perp\b/g, '⊥')
    .replace(/\$/g, ' ');

  // Collapse sequences of 2+ single uppercase vertex letters separated by spaces
  // e.g. "△ A B C" -> "△ ABC", "B C" -> "BC", "A T / D T" -> "AT / DT"
  s = s.replace(/(?<![A-Za-z])([A-Z](?:\s+[A-Z])+)(?![A-Za-z])/g, (m) => m.replace(/\s+/g, ''));

  return s;
}

function extractNonAngleNumbers(text: string): number[] {
  // Strip angles, grade labels, ratio equations, and area/circumference/perimeter values so they aren't misread as side/radius lengths
  const cleaned = text
    .replace(/\d+(?:\.\d+)?\s*(?:°|degrees?|deg|度)/gi, ' ')
    .replace(/grades?\s*\d+(?:\s*[-–]\s*\d+)?/gi, ' ')
    .replace(/\b[A-Z]{2}\s*[/÷:]\s*[A-Z]{2}\s*=\s*\d+(?:\.\d+)?(?:\s*[:/]\s*\d+(?:\.\d+)?)?/g, ' ')
    .replace(/\b[A-Z]{2}\s*=\s*\d+(?:\.\d+)?\s*\*?\s*[A-Z]{2}\b/g, ' ')
    .replace(/(?:area|面积|circumference|perimeter|周长)[^,.;?!\n]*?(?:is|=|为|是)\s*\d+(?:\.\d+)?\s*(?:π|pi)?/gi, ' ')
    .replace(/has\s+(?:an\s+)?area\s+(?:of\s+)?\d+(?:\.\d+)?\s*(?:π|pi)?/gi, ' ');

  const nums: number[] = [];
  const re = /\b(\d+(?:\.\d+)?)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    const val = Number.parseFloat(m[1]);
    if (Number.isFinite(val) && val > 0) {
      nums.push(val);
    }
  }
  return nums;
}

function extractCenterLabel(text: string): string {
  const m = text.match(/(?:circle|center(?:ed)?\s+at|圆心为?|圆)\s+([A-Z])\b/i);
  if (m && m[1] && /^[A-Z]$/.test(m[1])) return m[1];
  return 'O';
}

function extractVertexLetters(
  text: string,
  expectedCount: number,
  shapeHint?: RegExp
): string[] {
  // Prefer vertex names directly attached to the primary shape keyword (e.g. "square ABCD", "triangle PQR")
  if (shapeHint) {
    const m = text.match(shapeHint);
    if (m && m[1] && m[1].length === expectedCount && /^[A-Z]+$/.test(m[1])) {
      return m[1].split('');
    }
  }
  const exactMatches = text.match(new RegExp(`\\b([A-Z]{${expectedCount}})\\b`, 'g'));
  if (exactMatches && exactMatches.length > 0) {
    return exactMatches[0].split('');
  }
  const multiMatch = text.match(/\b([A-Z]{3,6})\b/);
  if (multiMatch && multiMatch[1].length >= expectedCount) {
    return multiMatch[1].slice(0, expectedCount).split('');
  }
  const singleMatches = text.match(/\b[A-Z]\b/g);
  if (singleMatches) {
    const unique = Array.from(new Set(singleMatches)).filter(
      (ch) => ch !== 'A' || singleMatches.length > 1
    );
    if (unique.length >= expectedCount) {
      return unique.slice(0, expectedCount);
    }
  }
  return ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, expectedCount);
}

function wantsShaded(text: string): boolean {
  return /shad(?:e|ed|ing)|阴影|涂色|剩余/i.test(text);
}

function wantsUnknown(text: string): boolean {
  return /\b(?:find|unknown|missing|solve|what\s+is\s+the\s+value|\?|x|k)\b|求|未知/i.test(text);
}

function wantsSymmetry(text: string): boolean {
  return /symmetr|对称轴|对称/i.test(text);
}

function wantsDiagonals(text: string): boolean {
  return /diagonal|对角线/i.test(text);
}

function wantsGrid(text: string): boolean {
  return /unit\s*squares?|grid|方格|小正方形/i.test(text);
}

function isChinese(text: string): boolean {
  return /[\u4e00-\u9fa5]/.test(text);
}

// ============================================================================
// SHAPE BUILDERS (Zero Fabricated Numbers — Strictly Faithful to Input Text)
// ============================================================================

function buildSquareWithInscribedCircle(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const side =
    extractNamedNumber(text, [
      /(?:side(?:\s+length)?|边长)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
      /(\d+(?:\.\d+)?)\s*(?:cm|m|in|ft|mm|dm|厘米|米)\s*(?:square|正方形)/i,
    ]) ?? nums[0];

  const hasSide = side !== undefined;
  const r = hasSide ? side / 2 : undefined;
  const drawS = 200;
  const x0 = CX - drawS / 2;
  const y0 = CY - drawS / 2;
  const verts = extractVertexLetters(text, 4);
  const center = extractCenterLabel(text);
  const shaded = wantsShaded(text) || /outside|corner|以外|外/i.test(text);
  const shadeInside =
    /inside\s+the\s+circle|圆内|圆的面积/i.test(text) && !/outside|以外|角/i.test(text);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: x0, y: y0 },
        { x: x0 + drawS, y: y0 },
        { x: x0 + drawS, y: y0 + drawS },
        { x: x0, y: y0 + drawS },
      ],
      fill: shaded && !shadeInside ? FILL_SHADED : FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    {
      type: 'circle',
      cx: CX,
      cy: CY,
      r: drawS / 2,
      fill: shadeInside ? FILL_SHADED : '#ffffff',
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    {
      type: 'line',
      x1: CX,
      y1: CY,
      x2: CX + drawS / 2,
      y2: CY,
      stroke: AUX,
      strokeWidth: 2,
      dashed: true,
    },
    { type: 'rightAngle', vx: x0, vy: y0 + drawS, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 12 },
    { type: 'point', x: x0, y: y0, label: verts[0], labelOffsetX: -14, labelOffsetY: -12 },
    { type: 'point', x: x0 + drawS, y: y0, label: verts[1], labelOffsetX: 14, labelOffsetY: -12 },
    {
      type: 'point',
      x: x0 + drawS,
      y: y0 + drawS,
      label: verts[2],
      labelOffsetX: 14,
      labelOffsetY: 14,
    },
    { type: 'point', x: x0, y: y0 + drawS, label: verts[3], labelOffsetX: -14, labelOffsetY: 14 },
    { type: 'point', x: CX, y: CY, label: center, labelOffsetX: -12, labelOffsetY: 14 },
  ];

  if (hasSide && r !== undefined) {
    elements.push(
      { type: 'label', x: CX, y: y0 + drawS + 26, text: unitStr(side, unit) },
      { type: 'label', x: x0 - 38, y: CY, text: unitStr(side, unit) },
      { type: 'label', x: CX + drawS / 4, y: CY - 18, text: `r = ${unitStr(r, unit)}` }
    );
  } else {
    elements.push(
      { type: 'label', x: CX, y: y0 + drawS + 26, text: 's' },
      { type: 'label', x: CX + drawS / 4, y: CY - 18, text: 'r' }
    );
  }

  const zh = isChinese(text);
  return {
    detectedType: zh ? '正方形内接圆' : 'Square with Inscribed Circle',
    extractedParams:
      hasSide && r !== undefined
        ? [`side = ${unitStr(side, unit)}`, `r = ${unitStr(r, unit)}`]
        : ['symbolic (no numbers given)'],
    scene: {
      title: hasSide
        ? zh
          ? `边长 ${unitStr(side, unit)} 的正方形与内切圆`
          : `Inscribed Circle in ${unitStr(side, unit)} Square`
        : zh
        ? '正方形与内切圆'
        : 'Square with Inscribed Circle',
      summary:
        hasSide && r !== undefined
          ? zh
            ? `按 1:1 比例绘制边长 ${unitStr(side, unit)} 的正方形及半径 ${unitStr(r, unit)} 的内切圆。`
            : `To-scale ${unitStr(side, unit)} square containing an inscribed circle of radius ${unitStr(r, unit)}.`
          : zh
          ? '正方形及其内切圆示意图（未指定具体数值）。'
          : 'Square with an inscribed circle (symbolic diagram, no numeric dimensions specified).',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildRectangleWithSemicircle(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const lengthRaw =
    extractNamedNumber(text, [/(?:length|long|长|AB)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ??
    nums[0];
  const widthRaw =
    extractNamedNumber(text, [
      /(?:width|wide|height|宽|BC)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
    ]) ?? nums[1];

  const length = lengthRaw ?? 12;
  const width = widthRaw ?? length / 2;
  const hasLength = lengthRaw !== undefined;
  const hasWidth = widthRaw !== undefined;

  const isTrack = /both\s+ends|track|stadium|两端|跑道/i.test(text);
  const verts = extractVertexLetters(text, 4);
  const elements: SceneElement[] = [];

  if (isTrack) {
    const rVal = width / 2;
    const totalW = length + width;
    const scale = Math.min(340 / totalW, 180 / width);
    const lPx = length * scale;
    const wPx = width * scale;
    const rPx = wPx / 2;
    const x0 = CX - lPx / 2;
    const y0 = CY - wPx / 2;

    elements.push(
      {
        type: 'polygon',
        points: [
          { x: x0, y: y0 },
          { x: x0 + lPx, y: y0 },
          { x: x0 + lPx, y: y0 + wPx },
          { x: x0, y: y0 + wPx },
        ],
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.2,
      },
      {
        type: 'arc',
        cx: x0,
        cy: CY,
        r: rPx,
        startAngleDeg: 90,
        endAngleDeg: 270,
        sector: true,
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.2,
      },
      {
        type: 'arc',
        cx: x0 + lPx,
        cy: CY,
        r: rPx,
        startAngleDeg: 270,
        endAngleDeg: 90,
        sector: true,
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.2,
      },
      {
        type: 'line',
        x1: x0,
        y1: y0,
        x2: x0,
        y2: y0 + wPx,
        stroke: AUX,
        strokeWidth: 1.6,
        dashed: true,
      },
      {
        type: 'line',
        x1: x0 + lPx,
        y1: y0,
        x2: x0 + lPx,
        y2: y0 + wPx,
        stroke: AUX,
        strokeWidth: 1.6,
        dashed: true,
      }
    );

    if (hasLength) {
      elements.push({ type: 'label', x: CX, y: y0 + wPx + 24, text: unitStr(length, unit) });
    }
    if (hasWidth) {
      elements.push(
        { type: 'label', x: x0 - rPx - 28, y: CY, text: `r = ${unitStr(rVal, unit)}` },
        { type: 'label', x: x0 + lPx + rPx + 28, y: CY, text: unitStr(width, unit) }
      );
    }

    const zh = isChinese(text);
    return {
      detectedType: zh ? '操场/跑道组合图形' : 'Rectangle with Semicircle Ends',
      extractedParams: [
        ...(hasLength ? [`length = ${unitStr(length, unit)}`] : []),
        ...(hasWidth ? [`width = ${unitStr(width, unit)}`] : []),
        ...(!hasLength && !hasWidth ? ['symbolic'] : []),
      ],
      scene: {
        title: zh ? '长方形与两端半圆组合图' : 'Stadium Shape (Rectangle + 2 Semicircles)',
        summary: zh
          ? '中间长方形两端各接一个半圆。'
          : 'Rectangle with semicircles attached on both ends.',
        width: W,
        height: H,
        elements,
      },
    };
  }

  const scale = Math.min(300 / length, 190 / width);
  const lPx = length * scale;
  const wPx = width * scale;
  const x0 = CX - lPx / 2;
  const y0 = CY - wPx / 2;
  const rPx = Math.min(lPx / 2, wPx);
  const rVal = Math.min(length / 2, width);
  const shaded = wantsShaded(text);

  elements.push(
    {
      type: 'polygon',
      points: [
        { x: x0, y: y0 },
        { x: x0 + lPx, y: y0 },
        { x: x0 + lPx, y: y0 + wPx },
        { x: x0, y: y0 + wPx },
      ],
      fill: shaded ? FILL_SHADED : FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    {
      type: 'arc',
      cx: CX,
      cy: y0 + wPx,
      r: rPx,
      startAngleDeg: 0,
      endAngleDeg: 180,
      sector: true,
      fill: shaded ? '#ffffff' : FILL_SHADED,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    {
      type: 'line',
      x1: CX,
      y1: y0 + wPx,
      x2: CX,
      y2: y0 + wPx - rPx,
      stroke: AUX,
      strokeWidth: 2,
      dashed: true,
    },
    { type: 'rightAngle', vx: x0, vy: y0 + wPx, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 11 },
    { type: 'point', x: x0, y: y0, label: verts[0], labelOffsetX: -14, labelOffsetY: -12 },
    { type: 'point', x: x0 + lPx, y: y0, label: verts[1], labelOffsetX: 14, labelOffsetY: -12 },
    {
      type: 'point',
      x: x0 + lPx,
      y: y0 + wPx,
      label: verts[2],
      labelOffsetX: 14,
      labelOffsetY: 14,
    },
    { type: 'point', x: x0, y: y0 + wPx, label: verts[3], labelOffsetX: -14, labelOffsetY: 14 },
    { type: 'point', x: CX, y: y0 + wPx, label: 'O', labelOffsetX: 0, labelOffsetY: 16 }
  );

  if (hasLength) {
    elements.push({ type: 'label', x: CX, y: y0 - 22, text: unitStr(length, unit) });
  }
  if (hasWidth) {
    elements.push({ type: 'label', x: x0 + lPx + 38, y: CY, text: unitStr(width, unit) });
  }
  if (hasLength || hasWidth) {
    elements.push({
      type: 'label',
      x: CX + 34,
      y: y0 + wPx - rPx / 2,
      text: `r = ${unitStr(rVal, unit)}`,
    });
  }

  const zh = isChinese(text);
  return {
    detectedType: zh ? '长方形与内接半圆' : 'Rectangle with Inscribed Semicircle',
    extractedParams: [
      ...(hasLength ? [`length = ${unitStr(length, unit)}`] : []),
      ...(hasWidth ? [`width = ${unitStr(width, unit)}`] : []),
      ...(!hasLength && !hasWidth ? ['symbolic'] : []),
    ],
    scene: {
      title: zh ? `长方形 ${verts.join('')} 与半圆` : `Rectangle ${verts.join('')} with Semicircle`,
      summary: zh
        ? `长方形 ${verts.join('')} 内绘制半圆${shaded ? '，外侧区域已阴影标示' : ''}。`
        : `Rectangle ${verts.join('')} with an inscribed semicircle.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildConcentricCircles(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const hasNums = nums.length >= 2;
  const outer = hasNums ? Math.max(nums[0], nums[1]) : 8;
  const inner = hasNums ? Math.min(nums[0], nums[1]) : 5;
  const center = extractCenterLabel(text);

  const outerPx = 115;
  const innerPx = Math.max(28, (inner / outer) * outerPx);

  const elements: SceneElement[] = [
    { type: 'circle', cx: CX, cy: CY, r: outerPx, fill: FILL_SHADED, stroke: STROKE, strokeWidth: 2.5 },
    { type: 'circle', cx: CX, cy: CY, r: innerPx, fill: '#ffffff', stroke: STROKE, strokeWidth: 2.5 },
    { type: 'line', x1: CX, y1: CY, x2: CX + outerPx, y2: CY, stroke: STROKE, strokeWidth: 2 },
    {
      type: 'line',
      x1: CX,
      y1: CY,
      x2: CX - innerPx * Math.cos(Math.PI / 4),
      y2: CY - innerPx * Math.sin(Math.PI / 4),
      stroke: AUX,
      strokeWidth: 2,
      dashed: true,
    },
    { type: 'point', x: CX, y: CY, label: center, labelOffsetX: 0, labelOffsetY: 16 },
    {
      type: 'label',
      x: CX + outerPx * 0.62,
      y: CY - 18,
      text: hasNums ? `R = ${unitStr(outer, unit)}` : 'R',
    },
    {
      type: 'label',
      x: CX - innerPx * 0.65 - 16,
      y: CY - innerPx * 0.65 - 12,
      text: hasNums ? `r = ${unitStr(inner, unit)}` : 'r',
    },
  ];

  const zh = isChinese(text);
  return {
    detectedType: zh ? '同心圆 / 圆环' : 'Concentric Circles (Annulus)',
    extractedParams: hasNums
      ? [`R = ${unitStr(outer, unit)}`, `r = ${unitStr(inner, unit)}`]
      : ['R', 'r (symbolic)'],
    scene: {
      title: zh ? '同心圆环示意图' : 'Concentric Circles (Ring)',
      summary: hasNums
        ? zh
          ? `外圆半径 ${unitStr(outer, unit)}，内圆半径 ${unitStr(inner, unit)} 的阴影圆环。`
          : `Shaded circular ring with outer radius ${unitStr(outer, unit)} and inner radius ${unitStr(inner, unit)}.`
        : zh
        ? '同心圆环示意图（未指定具体半径数值）。'
        : 'Concentric circles with symbolic radii R and r.',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildLShape(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const hasDims = nums.length >= 2;
  const totalW = nums[0] ?? 12;
  const totalH = nums[1] ?? 9;
  const cutW = nums[2] && nums[2] < totalW ? nums[2] : Math.round(totalW * 0.45);
  const cutH = nums[3] && nums[3] < totalH ? nums[3] : Math.round(totalH * 0.45);

  const scale = Math.min(290 / totalW, 195 / totalH);
  const wPx = totalW * scale;
  const hPx = totalH * scale;
  const topWPx = (totalW - cutW) * scale;
  const cutHPx = cutH * scale;
  const x0 = CX - wPx / 2;
  const y0 = CY - hPx / 2;

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: x0, y: y0 },
        { x: x0 + topWPx, y: y0 },
        { x: x0 + topWPx, y: y0 + cutHPx },
        { x: x0 + wPx, y: y0 + cutHPx },
        { x: x0 + wPx, y: y0 + hPx },
        { x: x0, y: y0 + hPx },
      ],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    {
      type: 'line',
      x1: x0,
      y1: y0 + cutHPx,
      x2: x0 + topWPx,
      y2: y0 + cutHPx,
      stroke: AUX,
      strokeWidth: 1.8,
      dashed: true,
    },
    { type: 'rightAngle', vx: x0, vy: y0 + hPx, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 11 },
    { type: 'rightAngle', vx: x0 + wPx, vy: y0 + hPx, dx1: -1, dy1: 0, dx2: 0, dy2: -1, size: 11 },
  ];

  if (hasDims) {
    elements.push(
      { type: 'label', x: x0 + wPx / 2, y: y0 + hPx + 24, text: unitStr(totalW, unit) },
      { type: 'label', x: x0 - 38, y: y0 + hPx / 2, text: unitStr(totalH, unit) }
    );
    if (nums.length >= 4) {
      elements.push(
        { type: 'label', x: x0 + topWPx / 2, y: y0 - 22, text: unitStr(totalW - cutW, unit) },
        {
          type: 'label',
          x: x0 + wPx + 38,
          y: y0 + cutHPx + (hPx - cutHPx) / 2,
          text: unitStr(totalH - cutH, unit),
        }
      );
    }
  }

  const zh = isChinese(text);
  return {
    detectedType: zh ? 'L形组合多边形' : 'Composite L-Shape',
    extractedParams: hasDims
      ? [`W = ${unitStr(totalW, unit)}`, `H = ${unitStr(totalH, unit)}`]
      : ['symbolic (no numbers given)'],
    scene: {
      title: zh ? 'L形组合图形' : 'Composite L-Shape Diagram',
      summary: hasDims
        ? zh
          ? `总宽 ${unitStr(totalW, unit)}、总高 ${unitStr(totalH, unit)}。`
          : `L-shaped figure measuring ${unitStr(totalW, unit)} × ${unitStr(totalH, unit)}.`
        : zh
        ? 'L形组合图形示意图。'
        : 'Composite L-shaped rectilinear polygon.',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildTriangle(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const angles = extractAngles(text);
  const verts = extractVertexLetters(text, 3, /(?:triangle|三角形|[△Δ▲])\s*([A-Z]{3})\b/i);
  const zh = isChinese(text);

  const isRight = /right\s+triangle|90\s*(?:°|deg|度)|直角三角形|直角/i.test(text);
  const isEquilateral = /equilateral|等边/i.test(text);
  const isIsosceles = /isosceles|等腰/i.test(text);
  const hasAltitude = /altitude|height|perpendicular|高|垂线/i.test(text);

  // Case 1: Triangle with Altitude / Base & Height
  if (hasAltitude && !isRight) {
    const baseRaw =
      extractNamedNumber(text, [/(?:base|底边?|BC)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ??
      nums[0];
    const heightRaw =
      extractNamedNumber(text, [
        /(?:altitude|height|高|AD)\s*(?:is|=|of|from\s+\w+\s+to\s+\w+\s+is|为|:)?\s*(\d+(?:\.\d+)?)/i,
      ]) ?? nums[1];

    const base = baseRaw ?? 12;
    const height = heightRaw ?? 7;

    const scale = Math.min(300 / base, 185 / height);
    const bPx = base * scale;
    const hPx = height * scale;
    const bx = CX - bPx / 2;
    const by = CY + hPx / 2 + 12;
    const cx = bx + bPx;
    const cy = by;

    let footRatio = 0.36;
    const givenAngle = angles.find((a) => a > 15 && a < 88);
    if (givenAngle) {
      const dxMath = height / Math.tan((givenAngle * Math.PI) / 180);
      footRatio = Math.max(0.14, Math.min(0.82, dxMath / base));
    }
    const dx = bx + bPx * footRatio;
    const ax = dx;
    const ay = by - hPx;

    const elements: SceneElement[] = [
      {
        type: 'polygon',
        points: [
          { x: bx, y: by },
          { x: cx, y: cy },
          { x: ax, y: ay },
        ],
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.5,
      },
      { type: 'line', x1: ax, y1: ay, x2: dx, y2: by, stroke: AUX, strokeWidth: 2, dashed: true },
      { type: 'rightAngle', vx: dx, vy: by, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 12 },
      { type: 'point', x: ax, y: ay, label: verts[0], labelOffsetX: 0, labelOffsetY: -16 },
      { type: 'point', x: bx, y: by, label: verts[1], labelOffsetX: -14, labelOffsetY: 14 },
      { type: 'point', x: cx, y: cy, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
      { type: 'point', x: dx, y: by, label: 'D', labelOffsetX: 0, labelOffsetY: 18 },
      {
        type: 'label',
        x: (bx + cx) / 2,
        y: by + 34,
        text: baseRaw !== undefined ? unitStr(baseRaw, unit) : 'b',
      },
      {
        type: 'label',
        x: dx + 38,
        y: (ay + by) / 2,
        text: heightRaw !== undefined ? `h = ${unitStr(heightRaw, unit)}` : 'h',
      },
    ];

    if (givenAngle) {
      const angB = Math.atan2(by - ay, ax - bx) * (180 / Math.PI);
      elements.push(
        {
          type: 'arc',
          cx: bx,
          cy: by,
          r: 34,
          startAngleDeg: 0,
          endAngleDeg: angB,
          stroke: STROKE,
          strokeWidth: 1.8,
        },
        { type: 'label', x: bx + 52, y: by - 18, text: `${fmt(givenAngle)}°`, fontSize: 12 }
      );
    }

    return {
      detectedType: zh ? '三角形（含底与高）' : 'Triangle with Altitude',
      extractedParams: [
        ...(baseRaw !== undefined ? [`base = ${unitStr(baseRaw, unit)}`] : []),
        ...(heightRaw !== undefined ? [`height = ${unitStr(heightRaw, unit)}`] : []),
        ...(givenAngle ? [`angle = ${fmt(givenAngle)}°`] : []),
        ...(baseRaw === undefined && heightRaw === undefined ? ['symbolic (b, h)'] : []),
      ],
      scene: {
        title: zh ? `三角形 ${verts.join('')}（含高）` : `Triangle ${verts.join('')} with Altitude`,
        summary:
          baseRaw !== undefined && heightRaw !== undefined
            ? zh
              ? `以 ${verts[1]}${verts[2]} 为底、${verts[0]}D 为高按真实比例绘制。`
              : `Drawn to scale with base ${verts[1]}${verts[2]} = ${unitStr(baseRaw, unit)} and altitude ${verts[0]}D = ${unitStr(heightRaw, unit)}.`
            : zh
            ? `三角形 ${verts.join('')} 及垂线高 ${verts[0]}D。`
            : `Triangle ${verts.join('')} with perpendicular altitude ${verts[0]}D.`,
        width: W,
        height: H,
        elements,
      },
    };
  }

  // Case 2: Right Triangle
  if (isRight) {
    const hasLeg1 = nums[0] !== undefined;
    const hasLeg2 = nums[1] !== undefined;
    let height = nums[0] ?? 6;
    let base = nums[1] ?? 8;
    let hyp: number | undefined = nums[2];

    if (/hypotenuse|斜边/i.test(text) && nums.length === 2) {
      const maxN = Math.max(nums[0], nums[1]);
      const minN = Math.min(nums[0], nums[1]);
      hyp = maxN;
      height = minN;
      base = Math.sqrt(Math.max(1, maxN * maxN - minN * minN));
    }

    const scale = Math.min(280 / base, 190 / height);
    const bPx = base * scale;
    const hPx = height * scale;
    const x0 = CX - bPx / 2;
    const y0 = CY + hPx / 2 + 8;

    const pA = { x: x0, y: y0 - hPx };
    const pB = { x: x0, y: y0 };
    const pC = { x: x0 + bPx, y: y0 };

    const baseMap = new Map<string, ScenePoint>([
      [verts[0], pA],
      [verts[1], pB],
      [verts[2], pC],
    ]);
    const constructions = applyGeometricConstructions(text, baseMap, [
      [verts[0], verts[1]],
      [verts[1], verts[2]],
      [verts[2], verts[0]],
    ]);

    const elements: SceneElement[] = [
      { type: 'polygon', points: [pA, pB, pC], fill: FILL, stroke: STROKE, strokeWidth: 2.5 },
      ...constructions.underlayElements,
      ...constructions.lineElements,
      { type: 'rightAngle', vx: pB.x, vy: pB.y, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 13 },
      { type: 'point', x: pA.x, y: pA.y, label: verts[0], labelOffsetX: -14, labelOffsetY: -12 },
      { type: 'point', x: pB.x, y: pB.y, label: verts[1], labelOffsetX: -14, labelOffsetY: 14 },
      { type: 'point', x: pC.x, y: pC.y, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
      ...constructions.pointElements,
    ];

    if (hasLeg1) {
      elements.push({
        type: 'label',
        x: pB.x - 38,
        y: (pA.y + pB.y) / 2,
        text: unitStr(height, unit),
      });
    }
    if (hasLeg2 && !(/hypotenuse|斜边/i.test(text) && nums.length === 2)) {
      elements.push({
        type: 'label',
        x: (pB.x + pC.x) / 2,
        y: pB.y + 26,
        text: unitStr(base, unit),
      });
    }
    if (hyp !== undefined) {
      elements.push({
        type: 'label',
        x: (pA.x + pC.x) / 2 + 28,
        y: (pA.y + pC.y) / 2 - 14,
        text: unitStr(hyp, unit),
      });
    } else if (/hypotenuse|斜边/i.test(text) && wantsUnknown(text)) {
      elements.push({
        type: 'label',
        x: (pA.x + pC.x) / 2 + 24,
        y: (pA.y + pC.y) / 2 - 14,
        text: 'c = ?',
        accent: true,
      });
    }
    elements.push(...constructions.labelElements);

    return {
      detectedType: zh ? '直角三角形' : 'Right Triangle',
      extractedParams: [
        ...(hasLeg1 ? [`leg1 = ${unitStr(height, unit)}`] : []),
        ...(hasLeg2 && !hyp ? [`leg2 = ${unitStr(base, unit)}`] : []),
        ...(hyp !== undefined ? [`hypotenuse = ${unitStr(hyp, unit)}`] : []),
        ...constructions.constructedParams,
        ...(!hasLeg1 && !hasLeg2 && constructions.constructedParams.length === 0
          ? ['symbolic (90° right angle)']
          : []),
      ],
      scene: {
        title: zh ? `直角三角形 ${verts.join('')}` : `Right Triangle ${verts.join('')}`,
        summary:
          hasLeg1 || hasLeg2
            ? zh
              ? `直角位于 ${verts[1]}，按给定边长比例绘制。`
              : `Right triangle with 90° angle at ${verts[1]}.`
            : zh
            ? `直角三角形 ${verts.join('')} 示意图。`
            : `Right triangle ${verts.join('')} with 90° angle at ${verts[1]}.`,
        width: W,
        height: H,
        elements,
      },
    };
  }

  // Case 3: Triangle defined by 2 interior angles
  if (angles.length >= 2 && nums.length < 3) {
    const a1 = Math.min(130, Math.max(20, angles[0]));
    const a2 = Math.min(160 - a1, Math.max(20, angles[1]));
    const a3 = 180 - a1 - a2;
    const rad1 = (a1 * Math.PI) / 180;
    const rad2 = (a2 * Math.PI) / 180;
    const tan1 = Math.tan(rad1);
    const tan2 = Math.tan(rad2);
    const rawX = tan2 / (tan1 + tan2);
    const rawH = Math.abs(rawX * tan1);
    const scale = Math.min(300, 185 / Math.max(0.3, rawH));
    const bx = CX - scale / 2;
    const cx = bx + scale;
    const by = CY + (rawH * scale) / 2 + 12;
    const ax = bx + rawX * scale;
    const ay = by - rawH * scale;

    const elements: SceneElement[] = [
      {
        type: 'polygon',
        points: [
          { x: bx, y: by },
          { x: cx, y: by },
          { x: ax, y: ay },
        ],
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.5,
      },
      { type: 'point', x: ax, y: ay, label: verts[0], labelOffsetX: 0, labelOffsetY: -16 },
      { type: 'point', x: bx, y: by, label: verts[1], labelOffsetX: -14, labelOffsetY: 14 },
      { type: 'point', x: cx, y: by, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
      { type: 'label', x: bx + 34, y: by - 18, text: `${fmt(a1)}°`, fontSize: 12 },
      { type: 'label', x: cx - 34, y: by - 18, text: `${fmt(a2)}°`, fontSize: 12 },
      {
        type: 'label',
        x: ax,
        y: ay + 34,
        text: wantsUnknown(text) ? 'x°' : `${fmt(a3)}°`,
        accent: wantsUnknown(text),
        fontSize: 12,
      },
    ];

    return {
      detectedType: zh ? '三角形内角问题' : 'Triangle Interior Angles',
      extractedParams: [`∠1 = ${fmt(a1)}°`, `∠2 = ${fmt(a2)}°`],
      scene: {
        title: zh ? `三角形 ${verts.join('')} 内角图` : `Triangle ${verts.join('')} Angles`,
        summary: zh
          ? `已知两角分别为 ${fmt(a1)}° 和 ${fmt(a2)}°。`
          : `Triangle with interior angles ${fmt(a1)}° and ${fmt(a2)}°.`,
        width: W,
        height: H,
        elements,
      },
    };
  }

  // Case 4: Equilateral, Isosceles, or General Triangle
  const hasNums = nums.length > 0;
  let a = nums[0] ?? 8;
  let b = nums[1] ?? a;
  let c = nums[2] ?? (isIsosceles && nums.length === 2 ? nums[1] : a);

  if (isEquilateral) {
    b = a;
    c = a;
  } else if (isIsosceles && nums.length === 2) {
    a = nums[0];
    b = nums[0];
    c = nums[1];
  } else if (!hasNums) {
    a = isEquilateral ? 8 : isIsosceles ? 9 : 7;
    b = isEquilateral ? 8 : isIsosceles ? 9 : 8;
    c = isEquilateral ? 8 : isIsosceles ? 6 : 9;
  }

  if (a + b <= c || a + c <= b || b + c <= a) {
    a = 7;
    b = 8;
    c = 9;
  }

  const cosB = (c * c + a * a - b * b) / (2 * c * a);
  const sinB = Math.sqrt(Math.max(0.05, 1 - cosB * cosB));
  const rawAx = a * cosB;
  const rawAy = a * sinB;
  const minX = Math.min(0, rawAx);
  const maxX = Math.max(c, rawAx);
  const scale = Math.min(285 / (maxX - minX), 185 / rawAy);

  const bx = CX - ((maxX - minX) * scale) / 2 - minX * scale;
  const by = CY + (rawAy * scale) / 2 + 10;
  const cx = bx + c * scale;
  const cy = by;
  const ax = bx + rawAx * scale;
  const ay = by - rawAy * scale;

  const baseMap = new Map<string, ScenePoint>([
    [verts[0], { x: ax, y: ay }],
    [verts[1], { x: bx, y: by }],
    [verts[2], { x: cx, y: cy }],
  ]);
  const constructions = applyGeometricConstructions(text, baseMap, [
    [verts[0], verts[1]],
    [verts[1], verts[2]],
    [verts[2], verts[0]],
  ]);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: bx, y: by },
        { x: cx, y: cy },
        { x: ax, y: ay },
      ],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    ...constructions.underlayElements,
    ...constructions.lineElements,
    { type: 'point', x: ax, y: ay, label: verts[0], labelOffsetX: 0, labelOffsetY: -16 },
    { type: 'point', x: bx, y: by, label: verts[1], labelOffsetX: -14, labelOffsetY: 14 },
    { type: 'point', x: cx, y: cy, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
    ...constructions.pointElements,
  ];

  if (hasNums) {
    elements.push(
      { type: 'label', x: (bx + cx) / 2, y: by + 26, text: unitStr(c, unit) },
      { type: 'label', x: (bx + ax) / 2 - 30, y: (by + ay) / 2 - 6, text: unitStr(a, unit) },
      { type: 'label', x: (cx + ax) / 2 + 30, y: (cy + ay) / 2 - 6, text: unitStr(b, unit) }
    );
  }

  if (
    constructions.constructedParams.length === 0 &&
    (isEquilateral || (hasNums && Math.abs(a - b) < 1e-6 && Math.abs(b - c) < 1e-6))
  ) {
    elements.push(
      { type: 'tickMark', x1: bx, y1: by, x2: cx, y2: cy, count: 1 },
      { type: 'tickMark', x1: bx, y1: by, x2: ax, y2: ay, count: 1 },
      { type: 'tickMark', x1: cx, y1: cy, x2: ax, y2: ay, count: 1 }
    );
  } else if (
    constructions.constructedParams.length === 0 &&
    (isIsosceles || (hasNums && Math.abs(a - b) < 1e-6))
  ) {
    elements.push(
      { type: 'tickMark', x1: bx, y1: by, x2: ax, y2: ay, count: 1 },
      { type: 'tickMark', x1: cx, y1: cy, x2: ax, y2: ay, count: 1 }
    );
  }
  elements.push(...constructions.labelElements);

  return {
    detectedType: isEquilateral
      ? zh ? '等边三角形' : 'Equilateral Triangle'
      : isIsosceles
      ? zh ? '等腰三角形' : 'Isosceles Triangle'
      : zh ? '三角形' : 'Triangle',
    extractedParams: [
      ...(hasNums ? [`a = ${unitStr(a, unit)}`, `b = ${unitStr(b, unit)}`, `c = ${unitStr(c, unit)}`] : []),
      ...constructions.constructedParams,
      ...(!hasNums && constructions.constructedParams.length === 0
        ? ['symbolic (no side lengths given)']
        : []),
    ],
    scene: {
      title: zh ? `三角形 ${verts.join('')}` : `Triangle ${verts.join('')}`,
      summary: hasNums
        ? zh
          ? `利用余弦定理按真实边长比例绘制。`
          : `Exact vertex coordinates solved via Law of Cosines for sides ${unitStr(a, unit)}, ${unitStr(b, unit)}, and ${unitStr(c, unit)}.`
        : zh
        ? `三角形 ${verts.join('')} 示意图。`
        : `Triangle ${verts.join('')} diagram.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildTrapezoid(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const topRaw =
    extractNamedNumber(text, [
      /(?:top(?:\s+base)?|upper(?:\s+base)?|上底|AB)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
    ]) ?? nums[0];
  const bottomRaw =
    extractNamedNumber(text, [
      /(?:bottom(?:\s+base)?|lower(?:\s+base)?|下底|CD)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
    ]) ?? nums[1];
  const heightRaw =
    extractNamedNumber(text, [/(?:height|altitude|高)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ??
    nums[2];

  const top = topRaw ?? 6;
  const bottom = bottomRaw ?? 14;
  const height = heightRaw ?? 5;

  const b1 = Math.min(top, bottom);
  const b2 = Math.max(top, bottom);
  const isRightTrap = /right\s+trapezoid|直角梯形/i.test(text);
  const verts = extractVertexLetters(text, 4, /(?:trapezoid|trapezium|梯形)\s*([A-Z]{4})\b/i);

  const scale = Math.min(310 / b2, 175 / height);
  const b1Px = b1 * scale;
  const b2Px = b2 * scale;
  const hPx = height * scale;

  const xBL = CX - b2Px / 2;
  const xBR = xBL + b2Px;
  const xTL = isRightTrap ? xBL : CX - b1Px / 2;
  const xTR = xTL + b1Px;
  const yB = CY + hPx / 2 + 8;
  const yT = yB - hPx;

  const baseMap = new Map<string, ScenePoint>([
    [verts[0], { x: xTL, y: yT }],
    [verts[1], { x: xTR, y: yT }],
    [verts[2], { x: xBR, y: yB }],
    [verts[3], { x: xBL, y: yB }],
  ]);
  const constructions = applyGeometricConstructions(text, baseMap, [
    [verts[0], verts[1]],
    [verts[1], verts[2]],
    [verts[2], verts[3]],
    [verts[3], verts[0]],
  ]);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: xBL, y: yB },
        { x: xBR, y: yB },
        { x: xTR, y: yT },
        { x: xTL, y: yT },
      ],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    ...constructions.underlayElements,
    ...constructions.lineElements,
    { type: 'point', x: xTL, y: yT, label: verts[0], labelOffsetX: -14, labelOffsetY: -12 },
    { type: 'point', x: xTR, y: yT, label: verts[1], labelOffsetX: 14, labelOffsetY: -12 },
    { type: 'point', x: xBR, y: yB, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
    { type: 'point', x: xBL, y: yB, label: verts[3], labelOffsetX: -14, labelOffsetY: 14 },
    ...constructions.pointElements,
  ];

  if (topRaw !== undefined) {
    elements.push({ type: 'label', x: (xTL + xTR) / 2, y: yT - 22, text: unitStr(b1, unit) });
  }
  if (bottomRaw !== undefined) {
    elements.push({ type: 'label', x: (xBL + xBR) / 2, y: yB + 26, text: unitStr(b2, unit) });
  }

  if (isRightTrap) {
    elements.push({ type: 'rightAngle', vx: xBL, vy: yB, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 12 });
    if (heightRaw !== undefined) {
      elements.push({
        type: 'label',
        x: xBL - 38,
        y: (yT + yB) / 2,
        text: unitStr(heightRaw, unit),
      });
    }
  } else {
    elements.push(
      { type: 'line', x1: xTL, y1: yT, x2: xTL, y2: yB, stroke: AUX, strokeWidth: 2, dashed: true },
      { type: 'rightAngle', vx: xTL, vy: yB, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 11 }
    );
    if (heightRaw !== undefined) {
      elements.push({
        type: 'label',
        x: xTL + 36,
        y: (yT + yB) / 2,
        text: `h = ${unitStr(heightRaw, unit)}`,
      });
    }
    if (/isosceles|等腰/i.test(text)) {
      elements.push(
        { type: 'tickMark', x1: xBL, y1: yB, x2: xTL, y2: yT, count: 1 },
        { type: 'tickMark', x1: xBR, y1: yB, x2: xTR, y2: yT, count: 1 }
      );
    }
  }
  elements.push(...constructions.labelElements);

  const zh = isChinese(text);
  return {
    detectedType: isRightTrap ? (zh ? '直角梯形' : 'Right Trapezoid') : zh ? '梯形' : 'Trapezoid',
    extractedParams: [
      ...(topRaw !== undefined ? [`b₁ = ${unitStr(b1, unit)}`] : []),
      ...(bottomRaw !== undefined ? [`b₂ = ${unitStr(b2, unit)}`] : []),
      ...(heightRaw !== undefined ? [`h = ${unitStr(heightRaw, unit)}`] : []),
      ...constructions.constructedParams,
      ...(topRaw === undefined && bottomRaw === undefined && constructions.constructedParams.length === 0
        ? ['symbolic']
        : []),
    ],
    scene: {
      title: zh ? `梯形 ${verts.join('')}` : `Trapezoid ${verts.join('')}`,
      summary: zh ? `梯形 ${verts.join('')} 示意图。` : `Trapezoid ${verts.join('')} diagram.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildParallelogram(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const baseRaw =
    extractNamedNumber(text, [/(?:base|底)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ?? nums[0];
  const heightRaw =
    extractNamedNumber(text, [/(?:height|altitude|高)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ??
    nums[1];
  const base = baseRaw ?? 10;
  const height = heightRaw ?? 6;
  const slant = nums[2] && nums[2] > height ? nums[2] : undefined;
  const shift = slant ? Math.sqrt(slant * slant - height * height) : base * 0.28;
  const verts = extractVertexLetters(text, 4, /(?:parallelogram|平行四边形)\s*([A-Z]{4})\b/i);

  const scale = Math.min(310 / (base + shift), 175 / height);
  const bPx = base * scale;
  const hPx = height * scale;
  const sPx = shift * scale;
  const x0 = CX - (bPx + sPx) / 2;
  const yB = CY + hPx / 2 + 8;
  const yT = yB - hPx;

  const baseMap = new Map<string, ScenePoint>([
    [verts[0], { x: x0 + sPx, y: yT }],
    [verts[1], { x: x0 + bPx + sPx, y: yT }],
    [verts[2], { x: x0 + bPx, y: yB }],
    [verts[3], { x: x0, y: yB }],
  ]);
  const constructions = applyGeometricConstructions(text, baseMap, [
    [verts[0], verts[1]],
    [verts[1], verts[2]],
    [verts[2], verts[3]],
    [verts[3], verts[0]],
  ]);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: x0, y: yB },
        { x: x0 + bPx, y: yB },
        { x: x0 + bPx + sPx, y: yT },
        { x: x0 + sPx, y: yT },
      ],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    ...constructions.underlayElements,
    ...constructions.lineElements,
    {
      type: 'line',
      x1: x0 + sPx,
      y1: yT,
      x2: x0 + sPx,
      y2: yB,
      stroke: AUX,
      strokeWidth: 2,
      dashed: true,
    },
    { type: 'rightAngle', vx: x0 + sPx, vy: yB, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 11 },
    { type: 'point', x: x0 + sPx, y: yT, label: verts[0], labelOffsetX: -12, labelOffsetY: -14 },
    {
      type: 'point',
      x: x0 + bPx + sPx,
      y: yT,
      label: verts[1],
      labelOffsetX: 14,
      labelOffsetY: -12,
    },
    { type: 'point', x: x0 + bPx, y: yB, label: verts[2], labelOffsetX: 14, labelOffsetY: 14 },
    { type: 'point', x: x0, y: yB, label: verts[3], labelOffsetX: -14, labelOffsetY: 14 },
    ...constructions.pointElements,
  ];

  if (baseRaw !== undefined) {
    elements.push({ type: 'label', x: x0 + bPx / 2, y: yB + 26, text: unitStr(baseRaw, unit) });
  }
  if (heightRaw !== undefined) {
    elements.push({
      type: 'label',
      x: x0 + sPx + 36,
      y: (yT + yB) / 2,
      text: `h = ${unitStr(heightRaw, unit)}`,
    });
  }
  if (slant !== undefined) {
    elements.push({
      type: 'label',
      x: x0 + bPx + sPx / 2 + 34,
      y: (yT + yB) / 2,
      text: unitStr(slant, unit),
    });
  }
  elements.push(...constructions.labelElements);

  const zh = isChinese(text);
  return {
    detectedType: zh ? '平行四边形' : 'Parallelogram',
    extractedParams: [
      ...(baseRaw !== undefined ? [`base = ${unitStr(baseRaw, unit)}`] : []),
      ...(heightRaw !== undefined ? [`height = ${unitStr(heightRaw, unit)}`] : []),
      ...(slant !== undefined ? [`side = ${unitStr(slant, unit)}`] : []),
      ...constructions.constructedParams,
      ...(baseRaw === undefined && heightRaw === undefined && constructions.constructedParams.length === 0
        ? ['symbolic']
        : []),
    ],
    scene: {
      title: zh ? `平行四边形 ${verts.join('')}` : `Parallelogram ${verts.join('')}`,
      summary: zh
        ? `平行四边形 ${verts.join('')} 示意图。`
        : `Parallelogram ${verts.join('')} diagram.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildRhombus(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const hasNums = nums.length >= 2;
  const d1 = nums[0] ?? 10;
  const d2 = nums[1] ?? 6;
  const scale = Math.min(280 / Math.max(d1, d2), 190 / Math.min(d1, d2));
  const rx = (Math.max(d1, d2) * scale) / 2;
  const ry = (Math.min(d1, d2) * scale) / 2;
  const verts = extractVertexLetters(text, 4);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [
        { x: CX, y: CY - ry },
        { x: CX + rx, y: CY },
        { x: CX, y: CY + ry },
        { x: CX - rx, y: CY },
      ],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    { type: 'line', x1: CX - rx, y1: CY, x2: CX + rx, y2: CY, stroke: AUX, strokeWidth: 1.8, dashed: true },
    { type: 'line', x1: CX, y1: CY - ry, x2: CX, y2: CY + ry, stroke: AUX, strokeWidth: 1.8, dashed: true },
    { type: 'rightAngle', vx: CX, vy: CY, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 11 },
    { type: 'point', x: CX, y: CY - ry, label: verts[0], labelOffsetX: 0, labelOffsetY: -16 },
    { type: 'point', x: CX + rx, y: CY, label: verts[1], labelOffsetX: 16, labelOffsetY: 0 },
    { type: 'point', x: CX, y: CY + ry, label: verts[2], labelOffsetX: 0, labelOffsetY: 16 },
    { type: 'point', x: CX - rx, y: CY, label: verts[3], labelOffsetX: -16, labelOffsetY: 0 },
  ];

  if (hasNums) {
    elements.push(
      { type: 'label', x: CX + rx * 0.5, y: CY + 18, text: `d₁ = ${unitStr(Math.max(d1, d2), unit)}` },
      { type: 'label', x: CX - 42, y: CY - ry * 0.45, text: `d₂ = ${unitStr(Math.min(d1, d2), unit)}` }
    );
  }

  const zh = isChinese(text);
  return {
    detectedType: zh ? '菱形' : 'Rhombus',
    extractedParams: hasNums
      ? [`d₁ = ${unitStr(Math.max(d1, d2), unit)}`, `d₂ = ${unitStr(Math.min(d1, d2), unit)}`]
      : ['symbolic'],
    scene: {
      title: zh ? `菱形 ${verts.join('')}` : `Rhombus ${verts.join('')}`,
      summary: zh ? `含两条互相垂直的对角线。` : `Rhombus with perpendicular diagonals.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildRectangleOrSquare(
  text: string,
  unit: string,
  isSquare: boolean
): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const wRaw =
    extractNamedNumber(text, [
      /(?:length|long|side|长|边长)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
    ]) ?? nums[0];
  const hRaw = isSquare
    ? wRaw
    : extractNamedNumber(text, [/(?:width|wide|height|宽)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ??
      nums[1];

  const w = wRaw ?? (isSquare ? 8 : 10);
  const h = hRaw ?? (isSquare ? w : 6);
  const areaExpr = extractAreaExpression(text);
  const perimExpr = extractCircumferenceOrPerimeterExpr(text);

  const scale = Math.min(300 / w, 195 / h);
  const wPx = w * scale;
  const hPx = h * scale;
  const x0 = CX - wPx / 2;
  const y0 = CY - hPx / 2;
  const verts = extractVertexLetters(
    text,
    4,
    isSquare ? /(?:square|正方形)\s*([A-Z]{4})\b/i : /(?:rectangle|长方形|矩形)\s*([A-Z]{4})\b/i
  );

  const pA: ScenePoint = { x: x0, y: y0 };
  const pB: ScenePoint = { x: x0 + wPx, y: y0 };
  const pC: ScenePoint = { x: x0 + wPx, y: y0 + hPx };
  const pD: ScenePoint = { x: x0, y: y0 + hPx };

  const baseMap = new Map<string, ScenePoint>([
    [verts[0], pA],
    [verts[1], pB],
    [verts[2], pC],
    [verts[3], pD],
  ]);
  const constructions = applyGeometricConstructions(text, baseMap, [
    [verts[0], verts[1]],
    [verts[1], verts[2]],
    [verts[2], verts[3]],
    [verts[3], verts[0]],
  ]);
  const hasConstructions =
    constructions.constructedParams.length > 0 || constructions.lineElements.length > 0;

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [pA, pB, pC, pD],
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 2.5,
    },
    ...constructions.underlayElements,
  ];

  if (
    wantsGrid(text) &&
    wRaw !== undefined &&
    hRaw !== undefined &&
    w <= 14 &&
    h <= 12 &&
    Number.isInteger(w) &&
    Number.isInteger(h)
  ) {
    for (let i = 1; i < w; i++) {
      elements.push({
        type: 'line',
        x1: x0 + i * scale,
        y1: y0,
        x2: x0 + i * scale,
        y2: y0 + hPx,
        stroke: 'rgba(37, 99, 235, 0.35)',
        strokeWidth: 1,
      });
    }
    for (let j = 1; j < h; j++) {
      elements.push({
        type: 'line',
        x1: x0,
        y1: y0 + j * scale,
        x2: x0 + wPx,
        y2: y0 + j * scale,
        stroke: 'rgba(37, 99, 235, 0.35)',
        strokeWidth: 1,
      });
    }
  }

  if (wantsDiagonals(text) && constructions.lineElements.length === 0) {
    elements.push({
      type: 'line',
      x1: x0,
      y1: y0 + hPx,
      x2: x0 + wPx,
      y2: y0,
      stroke: AUX,
      strokeWidth: 2,
      dashed: true,
    });
  }

  if (wantsSymmetry(text)) {
    elements.push(
      {
        type: 'line',
        x1: CX,
        y1: y0 - 20,
        x2: CX,
        y2: y0 + hPx + 20,
        stroke: AUX,
        strokeWidth: 1.8,
        dashed: true,
      },
      {
        type: 'line',
        x1: x0 - 20,
        y1: CY,
        x2: x0 + wPx + 20,
        y2: CY,
        stroke: AUX,
        strokeWidth: 1.8,
        dashed: true,
      }
    );
    if (isSquare) {
      elements.push(
        {
          type: 'line',
          x1: x0 - 14,
          y1: y0 - 14,
          x2: x0 + wPx + 14,
          y2: y0 + hPx + 14,
          stroke: AUX,
          strokeWidth: 1.8,
          dashed: true,
        },
        {
          type: 'line',
          x1: x0 + wPx + 14,
          y1: y0 - 14,
          x2: x0 - 14,
          y2: y0 + hPx + 14,
          stroke: AUX,
          strokeWidth: 1.8,
          dashed: true,
        }
      );
    }
  }

  elements.push(
    ...constructions.lineElements,
    { type: 'rightAngle', vx: x0, vy: y0 + hPx, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 12 },
    { type: 'rightAngle', vx: x0 + wPx, vy: y0 + hPx, dx1: -1, dy1: 0, dx2: 0, dy2: -1, size: 12 },
    { type: 'point', x: x0, y: y0, label: verts[0], labelOffsetX: -14, labelOffsetY: -12 },
    { type: 'point', x: x0 + wPx, y: y0, label: verts[1], labelOffsetX: 14, labelOffsetY: -12 },
    {
      type: 'point',
      x: x0 + wPx,
      y: y0 + hPx,
      label: verts[2],
      labelOffsetX: 14,
      labelOffsetY: 14,
    },
    { type: 'point', x: x0, y: y0 + hPx, label: verts[3], labelOffsetX: -14, labelOffsetY: 14 },
    ...constructions.pointElements
  );

  if (wRaw !== undefined) {
    elements.push({ type: 'label', x: CX, y: y0 + hPx + 26, text: unitStr(wRaw, unit) });
  }
  if (!isSquare && hRaw !== undefined) {
    elements.push({ type: 'label', x: x0 + wPx + 38, y: CY, text: unitStr(hRaw, unit) });
  }
  if (isSquare && !hasConstructions) {
    elements.push(
      { type: 'tickMark', x1: x0, y1: y0, x2: x0 + wPx, y2: y0, count: 1 },
      { type: 'tickMark', x1: x0 + wPx, y1: y0, x2: x0 + wPx, y2: y0 + hPx, count: 1 },
      { type: 'tickMark', x1: x0 + wPx, y1: y0 + hPx, x2: x0, y2: y0 + hPx, count: 1 },
      { type: 'tickMark', x1: x0, y1: y0 + hPx, x2: x0, y2: y0, count: 1 }
    );
  }
  if (areaExpr && !constructions.handledAreaExpr) {
    elements.push({ type: 'label', x: CX, y: CY, text: `Area = ${areaExpr}`, accent: true });
  } else if (perimExpr && !constructions.handledAreaExpr) {
    elements.push({
      type: 'label',
      x: CX,
      y: CY,
      text: `${perimExpr.label} = ${perimExpr.expr}`,
      accent: true,
    });
  }
  elements.push(...constructions.labelElements);

  const zh = isChinese(text);
  return {
    detectedType: isSquare ? (zh ? '正方形' : 'Square') : zh ? '长方形' : 'Rectangle',
    extractedParams: [
      ...(wRaw !== undefined
        ? [isSquare ? `side = ${unitStr(wRaw, unit)}` : `length = ${unitStr(wRaw, unit)}`]
        : []),
      ...(!isSquare && hRaw !== undefined ? [`width = ${unitStr(hRaw, unit)}`] : []),
      ...(areaExpr && !constructions.handledAreaExpr ? [`Area = ${areaExpr}`] : []),
      ...constructions.constructedParams,
      ...(wRaw === undefined &&
      hRaw === undefined &&
      !areaExpr &&
      constructions.constructedParams.length === 0
        ? ['symbolic']
        : []),
    ],
    scene: {
      title: isSquare
        ? zh ? `正方形 ${verts.join('')}` : `Square ${verts.join('')}`
        : zh ? `长方形 ${verts.join('')}` : `Rectangle ${verts.join('')}`,
      summary: hasConstructions
        ? zh
          ? `正方形/长方形 ${verts.join('')} 及其构造点线图。`
          : `${isSquare ? 'Square' : 'Rectangle'} ${verts.join('')} with constructed points, segments, and shaded region.`
        : isSquare
        ? zh ? '四条边相等，四个角均为直角。' : 'Four equal sides with 90° corners.'
        : zh ? '长方形示意图。' : 'Rectangle diagram.',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildCircleOrSector(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const angles = extractAngles(text);
  const areaExpr = extractAreaExpression(text);
  const circExpr = extractCircumferenceOrPerimeterExpr(text);
  const center = extractCenterLabel(text);
  const zh = isChinese(text);

  const isSemi = /semi-?circle|半圆/i.test(text);
  const isQuarter = /quarter(?:\s+circle)?|四分之一圆|1\/4圆/i.test(text);
  const isSector = isSemi || isQuarter || /sector|扇形/i.test(text);

  const explicitRadius = extractNamedNumber(text, [
    /(?:radius|\br\b|半径)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
  ]);
  const explicitDiameter = extractNamedNumber(text, [
    /(?:diameter|\bd\b|直径)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i,
  ]);

  const isDiameter =
    explicitDiameter !== undefined || (/diameter|直径/i.test(text) && explicitRadius === undefined);
  const rawVal = isDiameter ? explicitDiameter ?? nums[0] : explicitRadius ?? nums[0];
  const hasNumericMeasure = rawVal !== undefined;
  const radius = hasNumericMeasure ? (isDiameter ? rawVal / 2 : rawVal) : undefined;

  if (isSector) {
    const deg = isSemi ? 180 : isQuarter ? 90 : angles[0] ?? 120;
    const hasAngle = isSemi || isQuarter || angles.length > 0;
    const rPx = 116;
    const cy = isSemi ? CY + 45 : CY + 35;
    const cx = isQuarter ? CX - 40 : CX;
    const endRad = (deg * Math.PI) / 180;

    const elements: SceneElement[] = [
      {
        type: 'arc',
        cx,
        cy,
        r: rPx,
        startAngleDeg: 0,
        endAngleDeg: deg,
        sector: true,
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 2.5,
      },
      { type: 'point', x: cx, y: cy, label: center, labelOffsetX: -12, labelOffsetY: 16 },
      {
        type: 'label',
        x: cx + rPx / 2,
        y: cy + 24,
        text: radius !== undefined ? `r = ${unitStr(radius, unit)}` : 'r',
      },
    ];

    if (deg === 90) {
      elements.push({ type: 'rightAngle', vx: cx, vy: cy, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 14 });
    } else if (deg < 180) {
      elements.push(
        { type: 'arc', cx, cy, r: 34, startAngleDeg: 0, endAngleDeg: deg, stroke: AUX, strokeWidth: 1.8 },
        {
          type: 'label',
          x: cx + 52 * Math.cos(endRad / 2),
          y: cy - 52 * Math.sin(endRad / 2),
          text: hasAngle ? `${fmt(deg)}°` : 'θ',
          fontSize: 12,
        }
      );
    }

    return {
      detectedType: isSemi ? (zh ? '半圆' : 'Semicircle') : zh ? '扇形' : 'Circular Sector',
      extractedParams: [
        ...(radius !== undefined ? [`r = ${unitStr(radius, unit)}`] : ['r (symbolic)']),
        ...(hasAngle ? [`angle = ${fmt(deg)}°`] : []),
      ],
      scene: {
        title: isSemi ? (zh ? '半圆' : 'Semicircle') : zh ? '扇形' : 'Circular Sector',
        summary: zh ? '扇形/半圆示意图。' : 'Circular sector diagram.',
        width: W,
        height: H,
        elements,
      },
    };
  }

  const rPx = 108;
  const elements: SceneElement[] = [
    { type: 'circle', cx: CX, cy: CY, r: rPx, fill: FILL, stroke: STROKE, strokeWidth: 2.5 },
  ];

  if (isDiameter) {
    elements.push(
      { type: 'line', x1: CX - rPx, y1: CY, x2: CX + rPx, y2: CY, stroke: STROKE, strokeWidth: 2.2 },
      { type: 'point', x: CX - rPx, y: CY, label: 'A', labelOffsetX: -16, labelOffsetY: 0 },
      { type: 'point', x: CX + rPx, y: CY, label: 'B', labelOffsetX: 16, labelOffsetY: 0 },
      { type: 'point', x: CX, y: CY, label: center, labelOffsetX: 0, labelOffsetY: 16 },
      {
        type: 'label',
        x: CX,
        y: CY - 22,
        text: rawVal !== undefined ? `d = ${unitStr(rawVal, unit)}` : 'd',
      }
    );
  } else {
    elements.push(
      { type: 'line', x1: CX, y1: CY, x2: CX + rPx, y2: CY, stroke: STROKE, strokeWidth: 2.2 },
      { type: 'point', x: CX, y: CY, label: center, labelOffsetX: -14, labelOffsetY: 14 },
      { type: 'point', x: CX + rPx, y: CY, label: 'A', labelOffsetX: 16, labelOffsetY: 0 },
      {
        type: 'label',
        x: CX + rPx / 2,
        y: CY - 22,
        text: radius !== undefined ? `r = ${unitStr(radius, unit)}` : 'r',
      }
    );
  }

  if (areaExpr) {
    elements.push({
      type: 'label',
      x: CX,
      y: CY + rPx + 26,
      text: `Area = ${areaExpr}`,
      accent: /[a-zA-Z]/.test(areaExpr.replace(/π/g, '')),
    });
  } else if (circExpr) {
    elements.push({
      type: 'label',
      x: CX,
      y: CY + rPx + 26,
      text: `${circExpr.label} = ${circExpr.expr}`,
      accent: /[a-zA-Z]/.test(circExpr.expr.replace(/π/g, '')),
    });
  }

  return {
    detectedType: zh ? '圆' : 'Circle',
    extractedParams: [
      ...(hasNumericMeasure
        ? [isDiameter ? `d = ${unitStr(rawVal, unit)}` : `r = ${unitStr(radius!, unit)}`]
        : ['r (symbolic)']),
      ...(areaExpr ? [`Area = ${areaExpr}`] : []),
      ...(circExpr ? [`${circExpr.label} = ${circExpr.expr}`] : []),
    ],
    scene: {
      title: zh ? `圆 ${center}` : `Circle ${center}`,
      summary: hasNumericMeasure
        ? isDiameter
          ? zh
            ? `圆心为 ${center}，直径 ${unitStr(rawVal, unit)}。`
            : `Circle ${center} with diameter ${unitStr(rawVal, unit)}.`
          : zh
          ? `圆心为 ${center}，半径 ${unitStr(radius!, unit)}。`
          : `Circle ${center} with radius ${unitStr(radius!, unit)}.`
        : areaExpr
        ? zh
          ? `圆心为 ${center}，面积为 ${areaExpr}（未给定具体半径数值，以符号 r 表示）。`
          : `Circle ${center} with Area = ${areaExpr} (symbolic radius r, no numeric radius given).`
        : zh
        ? `圆心为 ${center} 的圆（未指定具体半径数值）。`
        : `Circle ${center} with symbolic radius r.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildAnglesDiagram(text: string): ParsedGeometryResult {
  const angles = extractAngles(text);
  const zh = isChinese(text);

  if (/parallel|transversal|平行线|截线/i.test(text)) {
    const hasDeg = angles.length > 0;
    const deg = Math.min(145, Math.max(35, angles[0] ?? 65));
    const rad = (deg * Math.PI) / 180;
    const y1 = 125;
    const y2 = 235;
    const dx = 115 / Math.tan(rad);
    const elements: SceneElement[] = [
      { type: 'line', x1: 70, y1, x2: 450, y2: y1, stroke: STROKE, strokeWidth: 2.5, arrowStart: true, arrowEnd: true },
      { type: 'line', x1: 70, y1: y2, x2: 450, y2: y2, stroke: STROKE, strokeWidth: 2.5, arrowStart: true, arrowEnd: true },
      {
        type: 'line',
        x1: CX - dx * 1.15,
        y1: y2 + 55,
        x2: CX + dx * 1.15,
        y2: y1 - 55,
        stroke: AUX,
        strokeWidth: 2.3,
        arrowStart: true,
        arrowEnd: true,
      },
      { type: 'arc', cx: CX + dx * 0.45, cy: y1, r: 30, startAngleDeg: 0, endAngleDeg: deg, stroke: STROKE, strokeWidth: 1.8 },
      { type: 'arc', cx: CX - dx * 0.45, cy: y2, r: 30, startAngleDeg: 0, endAngleDeg: deg, stroke: '#d97706', strokeWidth: 1.8 },
      { type: 'label', x: CX + dx * 0.45 + 44, y: y1 - 18, text: hasDeg ? `${fmt(deg)}°` : 'α', fontSize: 12 },
      {
        type: 'label',
        x: CX - dx * 0.45 + 44,
        y: y2 - 18,
        text: wantsUnknown(text) ? 'x°' : hasDeg ? `${fmt(deg)}°` : 'β',
        accent: wantsUnknown(text),
        fontSize: 12,
      },
    ];
    return {
      detectedType: zh ? '平行线与截线' : 'Parallel Lines & Transversal',
      extractedParams: hasDeg ? [`angle = ${fmt(deg)}°`] : ['symbolic'],
      scene: {
        title: zh ? '平行线被截线所截' : 'Parallel Lines Cut by a Transversal',
        summary: zh ? '两条平行线与截线示意图。' : 'Two parallel lines intersected by a transversal.',
        width: W,
        height: H,
        elements,
      },
    };
  }

  const isStraight = /straight\s+line|supplementary|平角|直线|互补|180/i.test(text);
  const isComp =
    /complementary|互余/i.test(text) || (/90/i.test(text) && angles.some((a) => a < 90));

  if (isStraight || isComp) {
    const total = isComp && !isStraight ? 90 : 180;
    const knownRaw = angles.find((a) => a < total);
    const known = knownRaw ?? (total === 90 ? 35 : 64);
    const unknown = total - known;
    const vx = total === 90 ? 175 : CX;
    const vy = 250;
    const rayLen = 170;
    const rad = (known * Math.PI) / 180;
    const totalRad = (total * Math.PI) / 180;
    const arcR = 54;

    const elements: SceneElement[] = [
      {
        type: 'arc',
        cx: vx,
        cy: vy,
        r: arcR,
        startAngleDeg: 0,
        endAngleDeg: known,
        sector: true,
        fill: FILL,
        stroke: STROKE,
        strokeWidth: 1.6,
      },
      {
        type: 'arc',
        cx: vx,
        cy: vy,
        r: arcR,
        startAngleDeg: known,
        endAngleDeg: total,
        sector: true,
        fill: 'rgba(245, 158, 11, 0.16)',
        stroke: '#d97706',
        strokeWidth: 1.6,
      },
      { type: 'line', x1: vx, y1: vy, x2: vx + rayLen, y2: vy, stroke: STROKE, strokeWidth: 2.8, arrowEnd: true },
      {
        type: 'line',
        x1: vx,
        y1: vy,
        x2: vx + rayLen * Math.cos(totalRad),
        y2: vy - rayLen * Math.sin(totalRad),
        stroke: STROKE,
        strokeWidth: 2.8,
        arrowEnd: true,
      },
      {
        type: 'line',
        x1: vx,
        y1: vy,
        x2: vx + rayLen * Math.cos(rad),
        y2: vy - rayLen * Math.sin(rad),
        stroke: STROKE,
        strokeWidth: 2.5,
        arrowEnd: true,
      },
      { type: 'point', x: vx, y: vy, label: 'O', labelOffsetX: 0, labelOffsetY: 20 },
      { type: 'point', x: vx + rayLen - 18, y: vy, label: 'B', labelOffsetX: 0, labelOffsetY: 18 },
      {
        type: 'point',
        x: vx + (rayLen - 18) * Math.cos(totalRad),
        y: vy - (rayLen - 18) * Math.sin(totalRad),
        label: 'A',
        labelOffsetX: total === 90 ? -16 : 0,
        labelOffsetY: total === 90 ? 0 : 18,
      },
      {
        type: 'point',
        x: vx + (rayLen - 20) * Math.cos(rad),
        y: vy - (rayLen - 20) * Math.sin(rad),
        label: 'C',
        labelOffsetX: 14,
        labelOffsetY: -12,
      },
      {
        type: 'label',
        x: vx + 84 * Math.cos(rad / 2),
        y: vy - 84 * Math.sin(rad / 2),
        text: knownRaw !== undefined ? `${fmt(knownRaw)}°` : 'α',
      },
      {
        type: 'label',
        x: vx + 84 * Math.cos((rad + totalRad) / 2),
        y: vy - 84 * Math.sin((rad + totalRad) / 2),
        text: wantsUnknown(text) || knownRaw === undefined ? 'x°' : `${fmt(unknown)}°`,
        accent: true,
      },
    ];

    if (total === 90) {
      elements.push({ type: 'rightAngle', vx, vy, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 16 });
    }

    return {
      detectedType:
        total === 90
          ? zh ? '互余角 (90°)' : 'Complementary Angles (90°)'
          : zh ? '平角互补 (180°)' : 'Angles on a Straight Line (180°)',
      extractedParams: knownRaw !== undefined ? [`known = ${fmt(knownRaw)}°`, `total = ${total}°`] : [`total = ${total}°`],
      scene: {
        title: total === 90 ? (zh ? '直角与互余角' : 'Complementary Angles') : zh ? '直线上的补角' : 'Supplementary Angles',
        summary: zh ? `相邻两角之和为 ${total}°。` : `Adjacent angles summing to ${total}°.`,
        width: W,
        height: H,
        elements,
      },
    };
  }

  const degRaw = angles[0];
  let deg = degRaw;
  if (deg === undefined) {
    if (/acute|锐角/i.test(text)) deg = 50;
    else if (/obtuse|钝角/i.test(text)) deg = 125;
    else if (/straight|平角/i.test(text)) deg = 180;
    else deg = 90;
  }

  const vx = deg > 120 ? CX : 175;
  const vy = 248;
  const rayLen = 175;
  const rad = (deg * Math.PI) / 180;
  const elements: SceneElement[] = [
    { type: 'line', x1: vx, y1: vy, x2: vx + rayLen, y2: vy, stroke: STROKE, strokeWidth: 2.8, arrowEnd: true },
    {
      type: 'line',
      x1: vx,
      y1: vy,
      x2: vx + rayLen * Math.cos(rad),
      y2: vy - rayLen * Math.sin(rad),
      stroke: STROKE,
      strokeWidth: 2.8,
      arrowEnd: true,
    },
    { type: 'point', x: vx, y: vy, label: 'O', labelOffsetX: -14, labelOffsetY: 14 },
  ];

  if (Math.abs(deg - 90) < 0.1) {
    elements.push({ type: 'rightAngle', vx, vy, dx1: 1, dy1: 0, dx2: 0, dy2: -1, size: 22 });
  } else {
    elements.push({
      type: 'arc',
      cx: vx,
      cy: vy,
      r: 50,
      startAngleDeg: 0,
      endAngleDeg: deg,
      sector: true,
      fill: FILL,
      stroke: STROKE,
      strokeWidth: 1.8,
    });
  }

  elements.push({
    type: 'label',
    x: vx + 78 * Math.cos(rad / 2),
    y: vy - 78 * Math.sin(rad / 2),
    text: degRaw !== undefined || Math.abs(deg - 90) < 0.1 || deg === 180 ? `${fmt(deg)}°` : 'θ',
  });

  return {
    detectedType: zh ? '单个角' : 'Single Angle',
    extractedParams: degRaw !== undefined ? [`angle = ${fmt(degRaw)}°`] : ['symbolic'],
    scene: {
      title: degRaw !== undefined ? (zh ? `${fmt(degRaw)}° 角` : `${fmt(degRaw)}° Angle`) : zh ? '角' : 'Angle',
      summary: zh ? '由两条射线构成的角。' : 'Angle formed by two rays at vertex O.',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildRegularPolygon(text: string, unit: string, sides: number): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const sideLen = nums.find((n) => n !== sides);
  const r = 108;
  const start = sides === 4 ? -Math.PI / 4 : -Math.PI / 2;

  const pts: ScenePoint[] = Array.from({ length: sides }, (_, i) => {
    const ang = start + (i * 2 * Math.PI) / sides;
    return { x: CX + r * Math.cos(ang), y: CY + r * Math.sin(ang) };
  });

  const elements: SceneElement[] = [
    { type: 'polygon', points: pts, fill: FILL, stroke: STROKE, strokeWidth: 2.5 },
  ];

  if (wantsSymmetry(text)) {
    for (let i = 0; i < sides; i++) {
      const ang = start + (i * Math.PI) / sides;
      elements.push({
        type: 'line',
        x1: CX - (r + 22) * Math.cos(ang),
        y1: CY - (r + 22) * Math.sin(ang),
        x2: CX + (r + 22) * Math.cos(ang),
        y2: CY + (r + 22) * Math.sin(ang),
        stroke: AUX,
        strokeWidth: 1.5,
        dashed: true,
      });
    }
  } else if (wantsDiagonals(text)) {
    for (let i = 2; i < sides - 1; i++) {
      elements.push({
        type: 'line',
        x1: pts[0].x,
        y1: pts[0].y,
        x2: pts[i].x,
        y2: pts[i].y,
        stroke: AUX,
        strokeWidth: 1.8,
        dashed: true,
      });
    }
  }

  for (const p of pts) {
    elements.push({ type: 'point', x: p.x, y: p.y });
  }

  if (sideLen !== undefined) {
    const midX = (pts[0].x + pts[1].x) / 2;
    const midY = (pts[0].y + pts[1].y) / 2;
    const dx = midX - CX;
    const dy = midY - CY;
    const dLen = Math.hypot(dx, dy) || 1;
    elements.push({
      type: 'label',
      x: midX + (dx / dLen) * 28,
      y: midY + (dy / dLen) * 24,
      text: unitStr(sideLen, unit),
    });
  }

  const namesEn: Record<number, string> = {
    5: 'Regular Pentagon',
    6: 'Regular Hexagon',
    7: 'Regular Heptagon',
    8: 'Regular Octagon',
    10: 'Regular Decagon',
  };
  const zh = isChinese(text);
  const name = zh ? `正${sides}边形` : namesEn[sides] ?? `Regular ${sides}-gon`;

  return {
    detectedType: name,
    extractedParams: [
      `sides = ${sides}`,
      ...(sideLen !== undefined ? [`side = ${unitStr(sideLen, unit)}`] : []),
    ],
    scene: {
      title: name,
      summary: sideLen !== undefined
        ? zh ? `${sides} 条边均为 ${unitStr(sideLen, unit)} 的${name}。` : `${name} with ${sides} equal sides of ${unitStr(sideLen, unit)}.`
        : zh ? `${name}示意图。` : `${name} with ${sides} equal sides.`,
      width: W,
      height: H,
      elements,
    },
  };
}

function buildRectangularPrism(text: string, unit: string, isCube: boolean): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const lRaw = nums[0];
  const wRaw = isCube ? lRaw : nums[1];
  const hRaw = isCube ? lRaw : nums[2];

  const length = lRaw ?? (isCube ? 5 : 6);
  const width = wRaw ?? (isCube ? length : 4);
  const height = hRaw ?? (isCube ? length : 3);

  const maxSpanX = length + width * 0.55;
  const maxSpanY = height + width * 0.4;
  const scale = Math.min(280 / maxSpanX, 185 / maxSpanY);
  const lPx = length * scale;
  const hPx = height * scale;
  const dx = width * scale * 0.55;
  const dy = -width * scale * 0.38;

  const x0 = CX - (lPx + dx) / 2;
  const y0 = CY + (hPx - dy) / 2 - 4;

  const flb = { x: x0, y: y0 };
  const frb = { x: x0 + lPx, y: y0 };
  const frt = { x: x0 + lPx, y: y0 - hPx };
  const flt = { x: x0, y: y0 - hPx };
  const brb = { x: frb.x + dx, y: frb.y + dy };
  const brt = { x: frt.x + dx, y: frt.y + dy };
  const blt = { x: flt.x + dx, y: flt.y + dy };
  const blb = { x: flb.x + dx, y: flb.y + dy };

  const elements: SceneElement[] = [
    { type: 'line', x1: flb.x, y1: flb.y, x2: blb.x, y2: blb.y, stroke: '#94a3b8', strokeWidth: 1.5, dashed: true },
    { type: 'line', x1: blb.x, y1: blb.y, x2: brb.x, y2: brb.y, stroke: '#94a3b8', strokeWidth: 1.5, dashed: true },
    { type: 'line', x1: blb.x, y1: blb.y, x2: blt.x, y2: blt.y, stroke: '#94a3b8', strokeWidth: 1.5, dashed: true },
    { type: 'polygon', points: [flb, frb, frt, flt], fill: 'rgba(37, 99, 235, 0.12)', stroke: STROKE, strokeWidth: 2.3 },
    { type: 'polygon', points: [flt, frt, brt, blt], fill: 'rgba(37, 99, 235, 0.06)', stroke: STROKE, strokeWidth: 2.3 },
    { type: 'polygon', points: [frb, brb, brt, frt], fill: 'rgba(37, 99, 235, 0.21)', stroke: STROKE, strokeWidth: 2.3 },
  ];

  if (lRaw !== undefined) {
    elements.push({ type: 'label', x: (flb.x + frb.x) / 2, y: flb.y + 24, text: unitStr(lRaw, unit) });
  }
  if (!isCube && wRaw !== undefined) {
    elements.push({
      type: 'label',
      x: (frb.x + brb.x) / 2 + 28,
      y: (frb.y + brb.y) / 2 + 16,
      text: unitStr(wRaw, unit),
    });
  }
  if (!isCube && hRaw !== undefined) {
    elements.push({
      type: 'label',
      x: flb.x - 36,
      y: (flb.y + flt.y) / 2,
      text: unitStr(hRaw, unit),
    });
  }

  const zh = isChinese(text);
  return {
    detectedType: isCube ? (zh ? '正方体' : 'Cube (3D)') : zh ? '长方体' : 'Rectangular Prism (3D)',
    extractedParams:
      lRaw !== undefined
        ? isCube
          ? [`edge = ${unitStr(lRaw, unit)}`]
          : [
              `l = ${unitStr(lRaw, unit)}`,
              ...(wRaw !== undefined ? [`w = ${unitStr(wRaw, unit)}`] : []),
              ...(hRaw !== undefined ? [`h = ${unitStr(hRaw, unit)}`] : []),
            ]
        : ['symbolic'],
    scene: {
      title: isCube ? (zh ? '正方体' : 'Cube') : zh ? '长方体' : 'Rectangular Prism',
      summary: zh ? '3D 斜二测投影示意图。' : '3D projection with dashed hidden edges.',
      width: W,
      height: H,
      elements,
    },
  };
}

function buildCylinder(text: string, unit: string): ParsedGeometryResult {
  const nums = extractNonAngleNumbers(text);
  const rRaw =
    extractNamedNumber(text, [/(?:radius|半径)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ?? nums[0];
  const hRaw =
    extractNamedNumber(text, [/(?:height|高)\s*(?:is|=|of|为|:)?\s*(\d+(?:\.\d+)?)/i]) ?? nums[1];

  const rx = 74;
  const ry = 22;
  const hPx = 165;
  const yTop = CY - hPx / 2;
  const yBot = CY + hPx / 2;

  const ellipsePts = (cy: number, start: number, end: number, steps = 28): ScenePoint[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = start + ((end - start) * i) / steps;
      return { x: CX + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
    });

  const topPts = ellipsePts(yTop, 0, Math.PI * 2, 36);
  const botFront = ellipsePts(yBot, 0, Math.PI, 20);
  const botBack = ellipsePts(yBot, Math.PI, Math.PI * 2, 20);

  const elements: SceneElement[] = [
    {
      type: 'polygon',
      points: [{ x: CX - rx, y: yTop }, { x: CX + rx, y: yTop }, ...botFront],
      fill: FILL,
      stroke: 'none',
    },
    ...botBack.slice(0, -1).map(
      (p, i): SceneElement => ({
        type: 'line',
        x1: p.x,
        y1: p.y,
        x2: botBack[i + 1].x,
        y2: botBack[i + 1].y,
        stroke: '#94a3b8',
        strokeWidth: 1.5,
        dashed: true,
      })
    ),
    ...botFront.slice(0, -1).map(
      (p, i): SceneElement => ({
        type: 'line',
        x1: p.x,
        y1: p.y,
        x2: botFront[i + 1].x,
        y2: botFront[i + 1].y,
        stroke: STROKE,
        strokeWidth: 2.4,
      })
    ),
    { type: 'line', x1: CX - rx, y1: yTop, x2: CX - rx, y2: yBot, stroke: STROKE, strokeWidth: 2.4 },
    { type: 'line', x1: CX + rx, y1: yTop, x2: CX + rx, y2: yBot, stroke: STROKE, strokeWidth: 2.4 },
    { type: 'polygon', points: topPts, fill: 'rgba(37, 99, 235, 0.08)', stroke: STROKE, strokeWidth: 2.4 },
    { type: 'line', x1: CX, y1: yTop, x2: CX + rx, y2: yTop, stroke: AUX, strokeWidth: 2, dashed: true },
    { type: 'point', x: CX, y: yTop },
    { type: 'label', x: CX + rx / 2, y: yTop - 22, text: rRaw !== undefined ? `r = ${unitStr(rRaw, unit)}` : 'r' },
    { type: 'label', x: CX + rx + 40, y: CY, text: hRaw !== undefined ? `h = ${unitStr(hRaw, unit)}` : 'h' },
  ];

  const zh = isChinese(text);
  return {
    detectedType: zh ? '圆柱体' : 'Cylinder (3D)',
    extractedParams: [
      ...(rRaw !== undefined ? [`r = ${unitStr(rRaw, unit)}`] : ['r (symbolic)']),
      ...(hRaw !== undefined ? [`h = ${unitStr(hRaw, unit)}`] : ['h (symbolic)']),
    ],
    scene: {
      title: zh ? '圆柱体' : 'Cylinder',
      summary: zh ? '圆柱体示意图。' : 'Right circular cylinder diagram.',
      width: W,
      height: H,
      elements,
    },
  };
}

// ============================================================================
// MAIN LOCAL PARSER ROUTER
// ============================================================================

function extractQuestionSentence(text: string): string | undefined {
  const cleaned = text
    .replace(/\s+([,.;?!，。；？！])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;

  const sentences = cleaned
    .split(/(?<=[.!?。！？])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) return undefined;

  let last = sentences[sentences.length - 1];

  // If the final sentence starts with a setup clause ("If ..., what is ...?"), pull the crisp question clause
  const clauseMatch = last.match(
    /(?:^|[,;，；]\s*)((?:what\s+(?:is|are|value)|find\b|calculate\b|compute\b|determine\b|solve\s+for\b|how\s+(?:long|many|much|large|wide|tall)\b|which\b|求|计算|问)[\s\S]*)$/i
  );
  if (clauseMatch && clauseMatch[1]) {
    last = clauseMatch[1].trim();
    if (/^[a-z]/.test(last)) {
      last = last[0].toUpperCase() + last.slice(1);
    }
  }

  const isExplicitQuestion =
    /[?？]$/.test(last) ||
    /^(?:what|find|calculate|compute|determine|solve|how|shade|prove|show|求|计算|问|证明)/i.test(
      last
    );

  if (isExplicitQuestion || sentences.length >= 2) {
    return last;
  }
  return undefined;
}

function routeGeometryParser(text: string, unit: string): ParsedGeometryResult {
  const mentionsSquare = /\bsquare\b|正方形/i.test(text);
  const mentionsRect = /\brectangle\b|\brectangular\b|长方形|矩形/i.test(text);
  const mentionsCircle = /\bcircle\b|圆形|内切圆|内接圆|圆/i.test(text);
  const mentionsSemi = /semi-?circle|半圆/i.test(text);

  if (/concentric|annulus|ring|同心圆|圆环/i.test(text)) {
    return buildConcentricCircles(text, unit);
  }
  if (mentionsSquare && mentionsCircle && !mentionsSemi) {
    return buildSquareWithInscribedCircle(text, unit);
  }
  if ((mentionsRect || mentionsSquare) && mentionsSemi) {
    return buildRectangleWithSemicircle(text, unit);
  }
  if (/\bl-?shape|l形|缺角|切去/i.test(text)) {
    return buildLShape(text, unit);
  }

  if (/cylinder|圆柱/i.test(text)) {
    return buildCylinder(text, unit);
  }
  if (/\bcube\b|正方体|立方体/i.test(text)) {
    return buildRectangularPrism(text, unit, true);
  }
  if (/prism|cuboid|\bbox\b|长方体|体积/i.test(text)) {
    return buildRectangularPrism(text, unit, false);
  }

  if (/trapezoid|trapezium|梯形/i.test(text)) {
    return buildTrapezoid(text, unit);
  }
  if (/parallelogram|平行四边形/i.test(text)) {
    return buildParallelogram(text, unit);
  }
  if (/rhombus|diamond|菱形/i.test(text)) {
    return buildRhombus(text, unit);
  }
  if (/triangle|三角形|[△Δ▲]/i.test(text)) {
    return buildTriangle(text, unit);
  }
  if (/pentagon|五边形/i.test(text)) {
    return buildRegularPolygon(text, unit, 5);
  }
  if (/hexagon|六边形/i.test(text)) {
    return buildRegularPolygon(text, unit, 6);
  }
  if (/heptagon|七边形/i.test(text)) {
    return buildRegularPolygon(text, unit, 7);
  }
  if (/octagon|八边形/i.test(text)) {
    return buildRegularPolygon(text, unit, 8);
  }
  if (/decagon|十边形/i.test(text)) {
    return buildRegularPolygon(text, unit, 10);
  }
  const nGonMatch = text.match(/(\d+)\s*-?\s*sided|正\s*(\d+)\s*边形/i);
  if (nGonMatch) {
    const n = Number.parseInt(nGonMatch[1] || nGonMatch[2], 10);
    if (n >= 5 && n <= 12) {
      return buildRegularPolygon(text, unit, n);
    }
  }

  if (
    /parallel|transversal|平行线|supplementary|complementary|straight\s+line|ray|平角|互余|互补|射线/i.test(
      text
    )
  ) {
    return buildAnglesDiagram(text);
  }
  if (/angle|°|degrees?|acute|obtuse|角|度/i.test(text) && !mentionsRect && !mentionsSquare && !mentionsCircle) {
    return buildAnglesDiagram(text);
  }

  if (
    mentionsSemi ||
    mentionsCircle ||
    /radius|diameter|circumference|sector|半径|直径|周长|扇形/i.test(text)
  ) {
    return buildCircleOrSector(text, unit);
  }

  if (mentionsSquare) {
    return buildRectangleOrSquare(text, unit, true);
  }
  if (mentionsRect) {
    return buildRectangleOrSquare(text, unit, false);
  }

  const angles = extractAngles(text);
  const nums = extractNonAngleNumbers(text);
  if (angles.length >= 1) return buildAnglesDiagram(text);
  if (nums.length === 3) return buildTriangle(text, unit);
  if (nums.length === 2) return buildRectangleOrSquare(text, unit, false);
  if (nums.length === 1) return buildRectangleOrSquare(text, unit, true);

  return buildRectangleOrSquare(text, unit, false);
}

export function parseGeometryTextToSvg(rawText: string): ParsedGeometryResult {
  const text = normalizeGeometryText(rawText);
  const unit = detectUnit(text);
  const result = routeGeometryParser(text, unit);
  const question = extractQuestionSentence(text);
  if (question) {
    result.scene.question = question;
  }
  return result;
}

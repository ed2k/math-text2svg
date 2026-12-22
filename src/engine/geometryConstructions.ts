import { SceneElement, ScenePoint } from '../types/svgScene';

const STROKE = '#1e3a8a';
const FILL_SHADED = 'rgba(37, 99, 235, 0.24)';
const AUX = '#059669';

export interface ConstructionOutput {
  underlayElements: SceneElement[]; // Shaded sub-polygons drawn beneath lines
  lineElements: SceneElement[]; // Diagonals, segments, altitudes, tick marks
  pointElements: SceneElement[]; // Newly constructed points (E, F, etc.)
  labelElements: SceneElement[]; // Sub-polygon area labels, etc.
  constructedParams: string[];
  handledAreaExpr: boolean;
}

function lineIntersection(
  p1: ScenePoint,
  p2: ScenePoint,
  p3: ScenePoint,
  p4: ScenePoint
): ScenePoint | null {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(denom) < 1e-6) return null;

  const t =
    ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / denom;

  const ix = p1.x + t * (p2.x - p1.x);
  const iy = p1.y + t * (p2.y - p1.y);
  if (!Number.isFinite(ix) || !Number.isFinite(iy)) return null;
  if (ix < 10 || ix > 510 || iy < 10 || iy > 350) return null;

  return { x: ix, y: iy };
}

function projectPointToLine(
  p: ScenePoint,
  a: ScenePoint,
  b: ScenePoint
): ScenePoint {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy || 1;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function computeOutwardOffset(
  pt: ScenePoint,
  center: ScenePoint,
  dist = 18
): { ox: number; oy: number } {
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return { ox: 0, oy: -dist };
  return { ox: (dx / len) * dist, oy: (dy / len) * dist };
}

function computeIntersectionLabelOffset(
  pt: ScenePoint,
  rayTargets: ScenePoint[],
  dist = 18
): { ox: number; oy: number } {
  if (rayTargets.length === 0) return { ox: dist, oy: -6 };

  const angles = rayTargets
    .map((target) => Math.atan2(target.y - pt.y, target.x - pt.x))
    .sort((a, b) => a - b);

  let bestGap = -1;
  let bestMid = 0;

  for (let i = 0; i < angles.length; i++) {
    const curr = angles[i];
    const next = i === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[i + 1];
    const gap = next - curr;
    if (gap > bestGap) {
      bestGap = gap;
      bestMid = curr + gap / 2;
    }
  }

  return {
    ox: Math.cos(bestMid) * dist,
    oy: Math.sin(bestMid) * dist,
  };
}

function polygonCentroid(pts: ScenePoint[]): ScenePoint {
  const n = pts.length || 1;
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / n, y: sy / n };
}

function isUpperLetters(s: string | undefined): s is string {
  return Boolean(s && /^[A-Z]+$/.test(s));
}

function segmentKey(a: string, b: string): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function applyGeometricConstructions(
  text: string,
  basePoints: Map<string, ScenePoint>,
  baseEdges: [string, string][]
): ConstructionOutput {
  const pointMap = new Map<string, ScenePoint>(basePoints);
  const constructedNames = new Set<string>();
  const pointOnSegmentHost = new Map<string, [string, string]>();
  const intersectionDefs = new Map<string, [string, string, string, string]>();
  const intersectionRays = new Map<string, ScenePoint[]>();
  const drawnSegments = new Set<string>(
    baseEdges.map(([a, b]) => segmentKey(a, b))
  );
  const drawnSegmentPairs: [ScenePoint, ScenePoint][] = baseEdges
    .map(([a, b]) => {
      const pa = pointMap.get(a);
      const pb = pointMap.get(b);
      return pa && pb ? ([pa, pb] as [ScenePoint, ScenePoint]) : null;
    })
    .filter((pair): pair is [ScenePoint, ScenePoint] => Boolean(pair));

  const pointOnSegment = (p: ScenePoint, s1: ScenePoint, s2: ScenePoint): boolean => {
    const cross = (p.y - s1.y) * (s2.x - s1.x) - (p.x - s1.x) * (s2.y - s1.y);
    if (Math.abs(cross) > 1.5 * Math.hypot(s2.x - s1.x, s2.y - s1.y)) return false;
    const minX = Math.min(s1.x, s2.x) - 1;
    const maxX = Math.max(s1.x, s2.x) + 1;
    const minY = Math.min(s1.y, s2.y) - 1;
    const maxY = Math.max(s1.y, s2.y) + 1;
    return p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
  };

  // Parse explicit segment ratios (e.g. "AT / DT = 3", "BT / ET = 4", "AE : EB = 1 : 2", "AT = 3 DT")
  interface SegmentRatio {
    num: string; // canonical unordered 2-letter key e.g. "AT"
    den: string; // canonical unordered 2-letter key e.g. "DT"
    value: number; // num / den
    rawLabel: string;
  }
  const canonicalSeg = (x: string, y: string) => (x < y ? `${x}${y}` : `${y}${x}`);
  const segmentRatios: SegmentRatio[] = [];
  const seenRatioKeys = new Set<string>();

  const pushRatio = (n1: string, n2: string, d1: string, d2: string, val: number, label: string) => {
    if (!isUpperLetters(n1) || !isUpperLetters(n2) || !isUpperLetters(d1) || !isUpperLetters(d2)) return;
    if (n1 === n2 || d1 === d2 || !Number.isFinite(val) || val <= 0) return;
    const num = canonicalSeg(n1, n2);
    const den = canonicalSeg(d1, d2);
    const key = `${num}/${den}`;
    if (seenRatioKeys.has(key)) return;
    seenRatioKeys.add(key);
    segmentRatios.push({ num, den, value: val, rawLabel: label });
  };

  // Pattern A: "AT / DT = 3" or "AT / DT = 3 / 2" or "AT : DT = 3 : 1"
  const ratioSlashRe =
    /\b([A-Z])([A-Z])\s*([/÷:])\s*([A-Z])([A-Z])\s*=\s*(\d+(?:\.\d+)?)(?:\s*[:/]\s*(\d+(?:\.\d+)?))?/g;
  let rMatch: RegExpExecArray | null;
  while ((rMatch = ratioSlashRe.exec(text)) !== null) {
    const r1 = Number.parseFloat(rMatch[6]);
    const r2 = rMatch[7] ? Number.parseFloat(rMatch[7]) : 1;
    if (r1 > 0 && r2 > 0) {
      const label = rMatch[7]
        ? `${rMatch[1]}${rMatch[2]}/${rMatch[4]}${rMatch[5]} = ${rMatch[6]}/${rMatch[7]}`
        : `${rMatch[1]}${rMatch[2]}/${rMatch[4]}${rMatch[5]} = ${rMatch[6]}`;
      pushRatio(rMatch[1], rMatch[2], rMatch[4], rMatch[5], r1 / r2, label);
    }
  }

  // Pattern B: "AT = 3 DT" or "BD = 2 DC"
  const ratioEqRe = /\b([A-Z])([A-Z])\s*=\s*(\d+(?:\.\d+)?)\s*\*?\s*([A-Z])([A-Z])\b/g;
  while ((rMatch = ratioEqRe.exec(text)) !== null) {
    const val = Number.parseFloat(rMatch[3]);
    if (val > 0) {
      pushRatio(
        rMatch[1],
        rMatch[2],
        rMatch[4],
        rMatch[5],
        val,
        `${rMatch[1]}${rMatch[2]} = ${rMatch[3]}·${rMatch[4]}${rMatch[5]}`
      );
    }
  }

  const lookupRatio = (p1: string, p2: string, q1: string, q2: string): SegmentRatio | null => {
    const targetNum = canonicalSeg(p1, p2);
    const targetDen = canonicalSeg(q1, q2);
    for (const r of segmentRatios) {
      if (r.num === targetNum && r.den === targetDen) return r;
      if (r.num === targetDen && r.den === targetNum) {
        return { num: targetNum, den: targetDen, value: 1 / r.value, rawLabel: r.rawLabel };
      }
    }
    return null;
  };

  const underlayElements: SceneElement[] = [];
  const lineElements: SceneElement[] = [];
  const pointElements: SceneElement[] = [];
  const labelElements: SceneElement[] = [];
  const constructedParams: string[] = [];
  let handledAreaExpr = false;

  const basePtsArray = Array.from(basePoints.values());
  const baseCenter = polygonCentroid(basePtsArray);

  const addSegmentIfNeeded = (a: string, b: string, dashed = false) => {
    const pa = pointMap.get(a);
    const pb = pointMap.get(b);
    if (!pa || !pb || a === b) return;
    const key = segmentKey(a, b);
    if (drawnSegments.has(key)) return;
    if (drawnSegmentPairs.some(([s1, s2]) => pointOnSegment(pa, s1, s2) && pointOnSegment(pb, s1, s2))) {
      drawnSegments.add(key);
      return;
    }
    drawnSegments.add(key);
    drawnSegmentPairs.push([pa, pb]);
    lineElements.push({
      type: 'line',
      x1: pa.x,
      y1: pa.y,
      x2: pb.x,
      y2: pb.y,
      stroke: dashed ? AUX : STROKE,
      strokeWidth: dashed ? 2 : 2.2,
      dashed,
    });
  };

  const registerPointOnSegment = (ptName: string, a: string, b: string): boolean => {
    if (!isUpperLetters(ptName) || !isUpperLetters(a) || !isUpperLetters(b) || a === b) return false;
    if (pointMap.has(ptName)) return false;
    const pa = pointMap.get(a);
    const pb = pointMap.get(b);
    if (!pa || !pb) return false;

    let t = 0.42;
    const directRatio = lookupRatio(a, ptName, ptName, b);
    if (directRatio && directRatio.value > 0) {
      t = directRatio.value / (directRatio.value + 1);
    }
    const pt: ScenePoint = {
      x: pa.x + t * (pb.x - pa.x),
      y: pa.y + t * (pb.y - pa.y),
    };
    pointMap.set(ptName, pt);
    constructedNames.add(ptName);
    pointOnSegmentHost.set(ptName, [a, b]);
    constructedParams.push(`${ptName} on ${a}${b}`);
    return true;
  };

  // Run up to 3 passes so chained constructions resolve (e.g., midpoint E -> intersection F -> midpoint G of EF)
  for (let pass = 0; pass < 3; pass++) {
    let progress = false;

    // 1. MIDPOINTS (English & Chinese)
    const midpointPatterns = [
      // "Point E is the midpoint of side CD" / "E is midpoint of CD"
      /(?:point\s+)?\b([A-Z])\b\s+is\s+(?:the\s+)?midpoint\s+of\s+(?:side\s+|segment\s+|line\s+|diagonal\s+)?\b([A-Z])([A-Z])\b/gi,
      // "midpoint E of side CD" / "midpoint E of CD"
      /midpoint\s+\b([A-Z])\b\s+of\s+(?:side\s+|segment\s+|line\s+|diagonal\s+)?\b([A-Z])([A-Z])\b/gi,
      // "E bisects CD"
      /\b([A-Z])\b\s+bisects\s+(?:side\s+|segment\s+)?\b([A-Z])([A-Z])\b/gi,
      // Chinese: "点 E 是 边 CD 的中点" / "E 为 CD 的中点"
      /(?:点\s*)?([A-Z])\s*(?:是|为)\s*(?:边|线段|对角线)?\s*([A-Z])([A-Z])\s*的中点/g,
      // Chinese: "CD 的中点 E" / "CD 的中点为 E"
      /([A-Z])([A-Z])\s*的中点\s*(?:为|是)?\s*([A-Z])/g,
      // "midpoint of side CD is E"
      /midpoint\s+of\s+(?:side\s+|segment\s+|line\s+|diagonal\s+)?\b([A-Z])([A-Z])\b\s+is\s+(?:point\s+)?\b([A-Z])\b/gi,
    ];

    for (let pi = 0; pi < midpointPatterns.length; pi++) {
      const re = midpointPatterns[pi];
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const ptLast = pi === 4 || pi === 5;
        const ptName = ptLast ? m[3] : m[1];
        const a = ptLast ? m[1] : m[2];
        const b = ptLast ? m[2] : m[3];
        if (!isUpperLetters(ptName) || !isUpperLetters(a) || !isUpperLetters(b) || a === b) continue;
        if (pointMap.has(ptName)) continue;
        const pa = pointMap.get(a);
        const pb = pointMap.get(b);
        if (pa && pb) {
          const mid: ScenePoint = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
          pointMap.set(ptName, mid);
          constructedNames.add(ptName);
          pointOnSegmentHost.set(ptName, [a, b]);
          constructedParams.push(`${ptName} = midpoint(${a}${b})`);
          // Add matching tick marks on the two half-segments
          lineElements.push(
            { type: 'tickMark', x1: pa.x, y1: pa.y, x2: mid.x, y2: mid.y, count: 1, stroke: AUX },
            { type: 'tickMark', x1: mid.x, y1: mid.y, x2: pb.x, y2: pb.y, count: 1, stroke: AUX }
          );
          progress = true;
        }
      }
    }

    // 2A. PLURAL "RESPECTIVELY" POINTS ON SEGMENTS
    // e.g. "points D and E lie on BC and AC, respectively"
    const pairedOnSegPatterns = [
      /(?:points?\s+)?\b([A-Z])\b\s+and\s+\b([A-Z])\b\s+(?:lie\s+on|are\s+on|are\s+points\s+on)\s+(?:sides?\s+|segments?\s+|lines?\s+)?\b([A-Z])([A-Z])\b\s+and\s+(?:sides?\s+|segments?\s+|lines?\s+)?\b([A-Z])([A-Z])\b(?:\s*,?\s*respectively)?/gi,
      /(?:点\s*)?([A-Z])\s*[、,，和与]\s*([A-Z])\s*分别在\s*(?:边|线段)?\s*([A-Z])([A-Z])\s*[、,，和与]\s*(?:边|线段)?\s*([A-Z])([A-Z])\s*上/g,
    ];
    for (const re of pairedOnSegPatterns) {
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        if (registerPointOnSegment(m[1], m[3], m[4])) progress = true;
        if (registerPointOnSegment(m[2], m[5], m[6])) progress = true;
      }
    }

    // 3-point "respectively": "points D, E, and F lie on BC, AC, and AB, respectively"
    const tripleOnSegRe =
      /(?:points?\s+)?\b([A-Z])\b\s*,\s*\b([A-Z])\b\s*,?\s*and\s+\b([A-Z])\b\s+(?:lie\s+on|are\s+on)\s+(?:sides?\s+|segments?\s+)?\b([A-Z])([A-Z])\b\s*,\s*\b([A-Z])([A-Z])\b\s*,?\s*and\s+\b([A-Z])([A-Z])\b(?:\s*,?\s*respectively)?/gi;
    let tm: RegExpExecArray | null;
    while ((tm = tripleOnSegRe.exec(text)) !== null) {
      if (registerPointOnSegment(tm[1], tm[4], tm[5])) progress = true;
      if (registerPointOnSegment(tm[2], tm[6], tm[7])) progress = true;
      if (registerPointOnSegment(tm[3], tm[8], tm[9])) progress = true;
    }

    // 2B. SINGULAR POINTS ON A SEGMENT
    const onSegmentPatterns = [
      /(?:point\s+)?\b([A-Z])\b\s+(?:lies\s+on|is\s+on|is\s+a\s+point\s+on)\s+(?:side\s+|segment\s+|diagonal\s+|line\s+)?\b([A-Z])([A-Z])\b/gi,
      /(?:点\s*)?([A-Z])\s*在\s*(?:边|线段|对角线)?\s*([A-Z])([A-Z])\s*上/g,
    ];
    for (const re of onSegmentPatterns) {
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        if (registerPointOnSegment(m[1], m[2], m[3])) progress = true;
      }
    }

    // 3. PERPENDICULAR FOOT / ALTITUDE (e.g. "perpendicular from A to BC at D")
    const perpPatterns = [
      /(?:perpendicular|altitude)\s+from\s+(?:point\s+|vertex\s+)?\b([A-Z])\b\s+to\s+(?:side\s+|line\s+|segment\s+)?\b([A-Z])([A-Z])\b\s+(?:meets\s+(?:[A-Z]{2}\s+)?at|at)\s+(?:point\s+)?\b([A-Z])\b/gi,
      /过\s*(?:点\s*)?([A-Z])\s*作\s*([A-Z])([A-Z])\s*的垂线[^，。,.\n]*?(?:交于|垂足为)\s*(?:点\s*)?([A-Z])/g,
    ];
    for (const re of perpPatterns) {
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const v = m[1];
        const a = m[2];
        const b = m[3];
        const footName = m[4];
        if (
          !isUpperLetters(v) ||
          !isUpperLetters(a) ||
          !isUpperLetters(b) ||
          !isUpperLetters(footName) ||
          a === b
        ) {
          continue;
        }
        if (pointMap.has(footName)) continue;
        const pv = pointMap.get(v);
        const pa = pointMap.get(a);
        const pb = pointMap.get(b);
        if (pv && pa && pb) {
          const foot = projectPointToLine(pv, pa, pb);
          pointMap.set(footName, foot);
          constructedNames.add(footName);
          pointOnSegmentHost.set(footName, [a, b]);
          constructedParams.push(`${v}${footName} ⊥ ${a}${b}`);
          addSegmentIfNeeded(v, footName, true);
          const dx1 = pb.x - foot.x;
          const dy1 = pb.y - foot.y;
          const dx2 = pv.x - foot.x;
          const dy2 = pv.y - foot.y;
          lineElements.push({
            type: 'rightAngle',
            vx: foot.x,
            vy: foot.y,
            dx1,
            dy1,
            dx2,
            dy2,
            size: 11,
          });
          progress = true;
        }
      }
    }

    // 4. LINE-LINE INTERSECTIONS (English & Chinese)
    const intersectionPatterns = [
      // "BE meets diagonal AC at F" / "segment BE intersects line AC at point F"
      /\b([A-Z])([A-Z])\b\s+(?:meets|intersects|crosses)\s+(?:diagonal\s+|side\s+|segment\s+|line\s+)?\b([A-Z])([A-Z])\b\s+at\s+(?:point\s+)?\b([A-Z])\b/gi,
      // "BE and AC intersect at F" / "diagonals AC and BD meet at O"
      /\b([A-Z])([A-Z])\b\s+(?:and|&)\s+(?:diagonal\s+|side\s+|segment\s+|line\s+)?\b([A-Z])([A-Z])\b\s+(?:intersect|meet|cross)\s+at\s+(?:point\s+)?\b([A-Z])\b/gi,
      // "F is the intersection of BE and AC"
      /(?:point\s+)?\b([A-Z])\b\s+is\s+the\s+intersection\s+(?:point\s+)?of\s+(?:diagonal\s+|segment\s+|line\s+)?\b([A-Z])([A-Z])\b\s+and\s+(?:diagonal\s+|segment\s+|line\s+)?\b([A-Z])([A-Z])\b/gi,
      // Chinese: "BE 与 (对角线)? AC 交于点 F" / "BE 和 AC 相交于 F"
      /([A-Z])([A-Z])\s*(?:与|和)\s*(?:对角线|线段|直线|边)?\s*([A-Z])([A-Z])\s*(?:相交于|交于)\s*(?:点\s*)?([A-Z])/g,
    ];

    for (let pi = 0; pi < intersectionPatterns.length; pi++) {
      const re = intersectionPatterns[pi];
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const ptName = pi === 2 ? m[1] : m[5];
        const a = pi === 2 ? m[2] : m[1];
        const b = pi === 2 ? m[3] : m[2];
        const c = pi === 2 ? m[4] : m[3];
        const d = pi === 2 ? m[5] : m[4];

        if (
          !isUpperLetters(ptName) ||
          !isUpperLetters(a) ||
          !isUpperLetters(b) ||
          !isUpperLetters(c) ||
          !isUpperLetters(d) ||
          a === b ||
          c === d
        ) {
          continue;
        }

        const pa = pointMap.get(a);
        const pb = pointMap.get(b);
        const pc = pointMap.get(c);
        const pd = pointMap.get(d);
        if (pa && pb && pc && pd) {
          if (!pointMap.has(ptName)) {
            const inter = lineIntersection(pa, pb, pc, pd);
            if (inter) {
              pointMap.set(ptName, inter);
              constructedNames.add(ptName);
              intersectionDefs.set(ptName, [a, b, c, d]);
              intersectionRays.set(ptName, [pa, pb, pc, pd]);
              constructedParams.push(`${ptName} = ${a}${b} ∩ ${c}${d}`);
              progress = true;
            }
          }
        }
      }
    }

    if (!progress) break;
  }

  // 4B. EXACT CEVIAN RATIO REFINEMENT (Mass Points / Barycentric Solver for triangles)
  // If T = AD ∩ BE in △ABC with D on BC, E on AC, and given AT/DT = u, BT/ET = v,
  // solve exact coordinates of D, E, and T so visual proportions match the problem exactly.
  const usedRatioLabels: string[] = [];
  if (basePoints.size === 3 && intersectionDefs.size > 0 && segmentRatios.length > 0) {
    const triVerts = Array.from(basePoints.keys());
    for (const [tName, [s1a, s1b, s2a, s2b]] of intersectionDefs.entries()) {
      // Identify cevian 1 (vertex v1 -> foot f1 on opposite side) and cevian 2 (vertex v2 -> foot f2)
      const resolveCevian = (p: string, q: string): { v: string; f: string } | null => {
        if (basePoints.has(p) && pointOnSegmentHost.has(q)) return { v: p, f: q };
        if (basePoints.has(q) && pointOnSegmentHost.has(p)) return { v: q, f: p };
        return null;
      };
      const c1 = resolveCevian(s1a, s1b);
      const c2 = resolveCevian(s2a, s2b);
      if (!c1 || !c2 || c1.v === c2.v) continue;

      const v3 = triVerts.find((v) => v !== c1.v && v !== c2.v);
      if (!v3) continue;

      const host1 = pointOnSegmentHost.get(c1.f);
      const host2 = pointOnSegmentHost.get(c2.f);
      if (!host1 || !host2) continue;

      const hostMatches = (host: [string, string], x: string, y: string) =>
        (host[0] === x && host[1] === y) || (host[0] === y && host[1] === x);
      if (!hostMatches(host1, c2.v, v3) || !hostMatches(host2, c1.v, v3)) continue;

      const r1 = lookupRatio(c1.v, tName, c1.f, tName); // v1T / f1T = u
      const r2 = lookupRatio(c2.v, tName, c2.f, tName); // v2T / f2T = v
      if (r1 && r2 && r1.value > 0 && r2.value > 0 && r1.value * r2.value > 1.001) {
        const u = r1.value;
        const v = r2.value;
        const det = u * v - 1;
        const m1 = (v + 1) / det; // mass at v1
        const m2 = (u + 1) / det; // mass at v2
        const m3 = 1; // mass at v3

        const p1 = basePoints.get(c1.v)!;
        const p2 = basePoints.get(c2.v)!;
        const p3 = basePoints.get(v3)!;

        // Exact foot f1 on segment v2-v3
        const newF1: ScenePoint = {
          x: (m2 * p2.x + m3 * p3.x) / (m2 + m3),
          y: (m2 * p2.y + m3 * p3.y) / (m2 + m3),
        };
        // Exact foot f2 on segment v1-v3
        const newF2: ScenePoint = {
          x: (m1 * p1.x + m3 * p3.x) / (m1 + m3),
          y: (m1 * p1.y + m3 * p3.y) / (m1 + m3),
        };
        // Exact intersection T
        const totalM = m1 + m2 + m3;
        const newT: ScenePoint = {
          x: (m1 * p1.x + m2 * p2.x + m3 * p3.x) / totalM,
          y: (m1 * p1.y + m2 * p2.y + m3 * p3.y) / totalM,
        };

        pointMap.set(c1.f, newF1);
        pointMap.set(c2.f, newF2);
        pointMap.set(tName, newT);
        intersectionRays.set(tName, [p1, newF1, p2, newF2]);

        usedRatioLabels.push(r1.rawLabel, r2.rawLabel);
        constructedParams.push(r1.rawLabel, r2.rawLabel);
      }
    }
  }

  // Now draw all intersection segments using final refined coordinates
  for (const [, [a, b, c, d]] of intersectionDefs.entries()) {
    addSegmentIfNeeded(a, b);
    addSegmentIfNeeded(c, d);
  }

  // Display given segment ratios neatly in open top-right corner when solved
  if (usedRatioLabels.length > 0) {
    usedRatioLabels.slice(0, 3).forEach((lbl, idx) => {
      labelElements.push({
        type: 'label',
        x: 442,
        y: 44 + idx * 22,
        text: lbl,
        accent: true,
        fontSize: 12,
      });
    });
  }

  // 5. EXPLICITLY MENTIONED SEGMENTS / DIAGONALS (e.g. "diagonal AC", "segment BE", "连接 BE")
  const explicitSegRe =
    /(?:diagonal|segment|line|chord|connect|draw|对角线|线段|连接)\s+\b([A-Z])([A-Z])\b/gi;
  let segMatch: RegExpExecArray | null;
  while ((segMatch = explicitSegRe.exec(text)) !== null) {
    const a = segMatch[1];
    const b = segMatch[2];
    if (isUpperLetters(a) && isUpperLetters(b) && a !== b && pointMap.has(a) && pointMap.has(b)) {
      addSegmentIfNeeded(a, b);
    }
  }
  const joinTwoRe =
    /(?:connect|join|segment|line)\s+\b([A-Z])\b\s+(?:to|and|with)\s+\b([A-Z])\b/gi;
  let joinMatch: RegExpExecArray | null;
  while ((joinMatch = joinTwoRe.exec(text)) !== null) {
    const a = joinMatch[1];
    const b = joinMatch[2];
    if (isUpperLetters(a) && isUpperLetters(b) && a !== b && pointMap.has(a) && pointMap.has(b)) {
      addSegmentIfNeeded(a, b);
    }
  }

  // 6. SUB-POLYGON SHADING & AREA LABELS (e.g. "The area of quadrilateral AFED is 45")
  const baseName = Array.from(basePoints.keys()).join('');
  const subPolyAreaPatterns = [
    /area\s+of\s+(?:the\s+)?(?:quadrilateral|triangle|polygon|trapezoid|shaded\s+region|figure)?\s*\b([A-Z]{3,6})\b\s*(?:is|=|equals?)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/gi,
    /(?:quadrilateral|triangle|polygon|trapezoid|figure)\s+\b([A-Z]{3,6})\b\s+has\s+(?:an\s+)?area\s+(?:of\s+)?([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/gi,
    /(?:四边形|三角形|多边形|阴影部分)?\s*([A-Z]{3,6})\s*的面积\s*(?:为|是|=)\s*([a-zA-Z0-9./]+\s*(?:π|pi\b)|[a-zA-Z0-9./]+)/g,
  ];

  const shadedPolys = new Set<string>();
  for (const re of subPolyAreaPatterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!isUpperLetters(m[1])) continue;
      const polyName = m[1];
      const expr = m[2].trim().replace(/\.+$/, '').replace(/\bpi\b/gi, 'π');
      if (!expr || polyName === baseName || /^(?:the|a|an|what|find)$/i.test(expr)) continue;
      const letters = polyName.split('');
      const pts = letters.map((ch) => pointMap.get(ch)).filter((p): p is ScenePoint => Boolean(p));
      if (pts.length === letters.length && pts.length >= 3) {
        handledAreaExpr = true;
        if (!shadedPolys.has(polyName)) {
          shadedPolys.add(polyName);
          underlayElements.push({
            type: 'polygon',
            points: pts,
            fill: FILL_SHADED,
            stroke: 'none',
          });
          // Ensure perimeter edges of the named sub-polygon are visible
          for (let i = 0; i < letters.length; i++) {
            addSegmentIfNeeded(letters[i], letters[(i + 1) % letters.length]);
          }
          const c = polygonCentroid(pts);
          labelElements.push({
            type: 'label',
            x: c.x,
            y: c.y,
            text: `Area(${polyName}) = ${expr}`,
            accent: true,
            fontSize: 11.5,
          });
          constructedParams.push(`Area(${polyName}) = ${expr}`);
        }
      }
    }
  }

  // Also shade any sub-polygon explicitly called "shaded triangle/quadrilateral XYZ" even without a numeric area
  const shadedOnlyRe =
    /(?:shaded|阴影)\s*(?:quadrilateral|triangle|region|polygon|四边形|三角形)?\s*\b([A-Z]{3,6})\b/gi;
  let shMatch: RegExpExecArray | null;
  while ((shMatch = shadedOnlyRe.exec(text)) !== null) {
    if (!isUpperLetters(shMatch[1])) continue;
    const polyName = shMatch[1];
    if (polyName === baseName || shadedPolys.has(polyName)) continue;
    const letters = polyName.split('');
    const pts = letters.map((ch) => pointMap.get(ch)).filter((p): p is ScenePoint => Boolean(p));
    if (pts.length === letters.length && pts.length >= 3) {
      shadedPolys.add(polyName);
      underlayElements.push({
        type: 'polygon',
        points: pts,
        fill: FILL_SHADED,
        stroke: 'none',
      });
    }
  }

  // 7. EMIT POINT ELEMENTS FOR ALL CONSTRUCTED POINTS WITH SMART NON-OVERLAPPING LABEL OFFSETS
  for (const name of constructedNames) {
    const pt = pointMap.get(name);
    if (!pt) continue;
    const rays = intersectionRays.get(name);
    const offset = rays
      ? computeIntersectionLabelOffset(pt, rays, 18)
      : computeOutwardOffset(pt, baseCenter, 18);

    pointElements.push({
      type: 'point',
      x: pt.x,
      y: pt.y,
      label: name,
      labelOffsetX: Math.round(offset.ox),
      labelOffsetY: Math.round(offset.oy),
      color: rays ? '#d97706' : AUX,
    });
  }

  return {
    underlayElements,
    lineElements,
    pointElements,
    labelElements,
    constructedParams,
    handledAreaExpr,
  };
}

import {
  CONCRETE_TOPICS,
  ConcreteTopicId,
  GeometryProblem,
  GradeBand,
  TopicId,
  Unit,
} from '../types/geometry';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeId(): string {
  return `geo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatNum(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return Number(value.toFixed(2)).toString();
}

function buildNumericChoices(correct: number, candidateDistractors: number[]): string[] {
  const seen = new Set<string>([formatNum(correct)]);
  const choices: string[] = [formatNum(correct)];

  for (const d of candidateDistractors) {
    if (d > 0 && Number.isFinite(d)) {
      const formatted = formatNum(d);
      if (!seen.has(formatted)) {
        seen.add(formatted);
        choices.push(formatted);
      }
    }
    if (choices.length >= 4) break;
  }

  let step = correct >= 20 ? 4 : 2;
  let offset = 1;
  while (choices.length < 4) {
    const delta = offset * step;
    const candidate = offset % 2 === 1 ? correct + delta : Math.max(1, correct - delta);
    const formatted = formatNum(candidate);
    if (!seen.has(formatted)) {
      seen.add(formatted);
      choices.push(formatted);
    }
    offset++;
    if (offset > 20) step += 1;
  }

  return shuffle(choices);
}

// ============================================================================
// 1. PERIMETER GENERATORS
// ============================================================================
function generatePerimeterProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  if (gradeBand === '1-2') {
    const variant = pick(['square', 'rectangle', 'triangle'] as const);
    if (variant === 'square') {
      const s = randInt(2, 9);
      const ans = 4 * s;
      return {
        id: makeId(),
        topic: 'perimeter',
        subtopic: 'Square Perimeter',
        gradeBand,
        unit,
        prompt: `Each side of this square measures ${s} ${unit}. What is the perimeter of the square?`,
        answerKind: 'number',
        correctAnswer: String(ans),
        numericAnswer: ans,
        answerUnit: unit,
        choices: buildNumericChoices(ans, [s * s, s * 2, ans + s, ans - 2]),
        formula: 'P = s + s + s + s = 4 × s',
        hints: [
          'Perimeter is the total distance all the way around the outside of a shape.',
          `A square has 4 equal sides, so add ${s} + ${s} + ${s} + ${s} (or multiply 4 × ${s}).`,
        ],
        solutionSteps: [
          `Identify the 4 equal sides: each side is ${s} ${unit}.`,
          `Add all four sides: ${s} + ${s} + ${s} + ${s} = ${ans} ${unit}.`,
        ],
        diagram: {
          kind: 'rectangle',
          width: s,
          height: s,
          unit,
          isSquare: true,
          showGridUnits: false,
          highlightMode: 'perimeter',
        },
      };
    }

    if (variant === 'rectangle') {
      const w = randInt(4, 10);
      const h = randInt(2, Math.min(7, w - 1));
      const ans = 2 * (w + h);
      return {
        id: makeId(),
        topic: 'perimeter',
        subtopic: 'Rectangle Perimeter',
        gradeBand,
        unit,
        prompt: `Find the perimeter of this rectangle with a length of ${w} ${unit} and a width of ${h} ${unit}.`,
        answerKind: 'number',
        correctAnswer: String(ans),
        numericAnswer: ans,
        answerUnit: unit,
        choices: buildNumericChoices(ans, [w + h, w * h, ans + 2, ans - 2]),
        formula: 'P = l + w + l + w',
        hints: [
          'Opposite sides of a rectangle have the same length.',
          `Add all four sides together: ${w} + ${h} + ${w} + ${h}.`,
        ],
        solutionSteps: [
          `Top and bottom sides are each ${w} ${unit}. Left and right sides are each ${h} ${unit}.`,
          `Add the four sides: ${w} + ${h} + ${w} + ${h} = ${ans} ${unit}.`,
        ],
        diagram: {
          kind: 'rectangle',
          width: w,
          height: h,
          unit,
          isSquare: false,
          showGridUnits: false,
          highlightMode: 'perimeter',
        },
      };
    }

    const a = randInt(3, 8);
    const b = randInt(3, 8);
    const c = randInt(Math.max(2, Math.abs(a - b) + 1), Math.min(10, a + b - 1));
    const ans = a + b + c;
    return {
      id: makeId(),
      topic: 'perimeter',
      subtopic: 'Triangle Perimeter',
      gradeBand,
      unit,
      prompt: `A triangle has sides measuring ${a} ${unit}, ${b} ${unit}, and ${c} ${unit}. What is its perimeter?`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: unit,
      choices: buildNumericChoices(ans, [a + b, ans + 3, ans - 2, a * 3]),
      formula: 'P = a + b + c',
      hints: [
        'To find the perimeter of a triangle, add the lengths of all 3 sides.',
        `Set up the sum: ${a} + ${b} + ${c}.`,
      ],
      solutionSteps: [
        `List the three side lengths: ${a} ${unit}, ${b} ${unit}, and ${c} ${unit}.`,
        `Add them together: ${a} + ${b} + ${c} = ${ans} ${unit}.`,
      ],
      diagram: {
        kind: 'triangle',
        variant: a === b && b === c ? 'equilateral' : a === b || b === c || a === c ? 'isosceles' : 'scalene',
        base: c,
        sideA: a,
        sideB: b,
        sideC: c,
        unit,
        highlightMode: 'perimeter',
      },
    };
  }

  if (gradeBand === '3-4') {
    const variant = pick(['regularPolygon', 'missingSide', 'rectangle'] as const);
    if (variant === 'regularPolygon') {
      const poly = pick([
        { sides: 5, name: 'regular pentagon' },
        { sides: 6, name: 'regular hexagon' },
        { sides: 8, name: 'regular octagon' },
      ]);
      const side = randInt(3, 12);
      const ans = poly.sides * side;
      return {
        id: makeId(),
        topic: 'perimeter',
        subtopic: 'Regular Polygon Perimeter',
        gradeBand,
        unit,
        prompt: `Every side of this ${poly.name} is ${side} ${unit} long. What is its total perimeter?`,
        answerKind: 'number',
        correctAnswer: String(ans),
        numericAnswer: ans,
        answerUnit: unit,
        choices: buildNumericChoices(ans, [(poly.sides - 1) * side, (poly.sides + 1) * side, side * side, ans + side]),
        formula: `P = ${poly.sides} × s`,
        hints: [
          `A ${poly.name} has ${poly.sides} equal sides.`,
          `Multiply the number of sides (${poly.sides}) by the length of one side (${side} ${unit}).`,
        ],
        solutionSteps: [
          `Count the equal sides of the ${poly.name}: ${poly.sides} sides.`,
          `Multiply: ${poly.sides} × ${side} = ${ans} ${unit}.`,
        ],
        diagram: {
          kind: 'regularPolygon',
          sides: poly.sides,
          sideLength: side,
          unit,
          name: poly.name,
          showSideLength: true,
          highlightMode: 'perimeter',
        },
      };
    }

    if (variant === 'missingSide') {
      const w = randInt(6, 15);
      const h = randInt(3, 10);
      const p = 2 * (w + h);
      return {
        id: makeId(),
        topic: 'perimeter',
        subtopic: 'Missing Rectangle Side',
        gradeBand,
        unit,
        prompt: `This rectangle has a total perimeter of ${p} ${unit} and a length of ${w} ${unit}. What is its missing width (w)?`,
        answerKind: 'number',
        correctAnswer: String(h),
        numericAnswer: h,
        answerUnit: unit,
        choices: buildNumericChoices(h, [p - w, p - 2 * w, h * 2, w - h]),
        formula: 'w = (P − 2 × l) ÷ 2',
        hints: [
          `Two of the sides are each ${w} ${unit}, so together they account for ${2 * w} ${unit} of the perimeter.`,
          `Subtract ${2 * w} from ${p}, then divide by 2 to find one missing width.`,
        ],
        solutionSteps: [
          `Find the sum of the two known lengths: ${w} + ${w} = ${2 * w} ${unit}.`,
          `Subtract from the perimeter: ${p} − ${2 * w} = ${2 * h} ${unit} left for the two widths.`,
          `Divide by 2: ${2 * h} ÷ 2 = ${h} ${unit}.`,
        ],
        diagram: {
          kind: 'rectangle',
          width: w,
          height: h,
          unit,
          isSquare: false,
          showGridUnits: false,
          unknownSide: 'height',
          highlightMode: 'perimeter',
        },
      };
    }

    const w = randInt(8, 18);
    const h = randInt(4, 12);
    const ans = 2 * (w + h);
    return {
      id: makeId(),
      topic: 'perimeter',
      subtopic: 'Rectangle Perimeter',
      gradeBand,
      unit,
      prompt: `A rectangular garden measures ${w} ${unit} long and ${h} ${unit} wide. How much fencing is needed to go all the way around it?`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: unit,
      choices: buildNumericChoices(ans, [w * h, w + h, ans + 4, ans - 4]),
      formula: 'P = 2 × (l + w)',
      hints: [
        'Going all the way around the garden means finding the perimeter.',
        `Add length and width (${w} + ${h} = ${w + h}), then multiply by 2.`,
      ],
      solutionSteps: [
        `Add one length and one width: ${w} + ${h} = ${w + h} ${unit}.`,
        `Multiply by 2 for all four sides: 2 × ${w + h} = ${ans} ${unit}.`,
      ],
      diagram: {
        kind: 'rectangle',
        width: w,
        height: h,
        unit,
        isSquare: false,
        showGridUnits: false,
        highlightMode: 'perimeter',
      },
    };
  }

  // Grades 5-6: L-shape perimeter or Parallelogram perimeter
  const variant = pick(['lShape', 'parallelogram'] as const);
  if (variant === 'lShape') {
    const totalW = randInt(10, 18);
    const totalH = randInt(8, 14);
    const cutW = randInt(3, Math.floor(totalW / 2));
    const cutH = randInt(3, Math.floor(totalH / 2));
    const ans = 2 * (totalW + totalH);
    const topW = totalW - cutW;
    const rightH = totalH - cutH;
    return {
      id: makeId(),
      topic: 'perimeter',
      subtopic: 'Composite L-Shape Perimeter',
      gradeBand,
      unit,
      prompt: `Find the perimeter of this L-shaped floor plan. All corners are right angles.`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: unit,
      choices: buildNumericChoices(ans, [
        totalW + totalH + topW + rightH,
        ans - cutW - cutH,
        totalW * totalH - cutW * cutH,
        ans + cutW,
      ]),
      formula: 'P = sum of all 6 outer sides',
      hints: [
        'First find the two inner step edges by subtracting from the full width and full height.',
        `The horizontal step is ${totalW} − ${topW} = ${cutW} ${unit}, and the vertical step is ${totalH} − ${rightH} = ${cutH} ${unit}. Now add all 6 sides.`,
      ],
      solutionSteps: [
        `Find the missing inner edges: horizontal step = ${totalW} − ${topW} = ${cutW} ${unit}; vertical step = ${totalH} − ${rightH} = ${cutH} ${unit}.`,
        `Add all 6 sides around the boundary: ${totalW} + ${totalH} + ${topW} + ${cutH} + ${cutW} + ${rightH} = ${ans} ${unit}.`,
        `Notice a neat shortcut: an L-shape has the same perimeter as the enclosing ${totalW} × ${totalH} rectangle, 2 × (${totalW} + ${totalH}) = ${ans} ${unit}.`,
      ],
      diagram: {
        kind: 'lShape',
        totalW,
        totalH,
        cutW,
        cutH,
        unit,
        highlightMode: 'perimeter',
      },
    };
  }

  const base = randInt(9, 18);
  const slant = randInt(5, 12);
  const height = randInt(4, slant - 1);
  const ans = 2 * (base + slant);
  return {
    id: makeId(),
    topic: 'perimeter',
    subtopic: 'Parallelogram Perimeter',
    gradeBand,
    unit,
    prompt: `Find the perimeter of this parallelogram. Be careful to use only the outer side lengths, not the interior height.`,
    answerKind: 'number',
    correctAnswer: String(ans),
    numericAnswer: ans,
    answerUnit: unit,
    choices: buildNumericChoices(ans, [2 * (base + height), base * height, base + slant, base * slant]),
    formula: 'P = 2 × (base + side)',
    hints: [
      'Perimeter only counts the outer edges—ignore the dashed height line inside the shape.',
      `Add the two outer edge lengths (${base} + ${slant}) and multiply by 2.`,
    ],
    solutionSteps: [
      `Identify the outer side lengths: base = ${base} ${unit}, slanted side = ${slant} ${unit}.`,
      `Opposite sides are equal, so P = 2 × (${base} + ${slant}) = 2 × ${base + slant} = ${ans} ${unit}.`,
    ],
    diagram: {
      kind: 'parallelogram',
      base,
      height,
      slant,
      unit,
      highlightMode: 'perimeter',
    },
  };
}

// ============================================================================
// 2. AREA GENERATORS
// ============================================================================
function generateAreaProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  const areaUnit = `${unit}²`;

  if (gradeBand === '1-2') {
    const w = randInt(2, 6);
    const h = randInt(2, 5);
    const ans = w * h;
    return {
      id: makeId(),
      topic: 'area',
      subtopic: 'Counting Unit Squares',
      gradeBand,
      unit,
      prompt: `Each small square in this ${w} by ${h} rectangle has an area of 1 square ${unit}. What is the total area of the rectangle?`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: areaUnit,
      choices: buildNumericChoices(ans, [2 * (w + h), w + h, ans + w, Math.max(1, ans - h)]),
      formula: 'Area = rows × columns',
      hints: [
        'Area tells us how many 1-by-1 unit squares fit inside a shape without overlapping.',
        `There are ${h} rows with ${w} squares in each row. Skip-count by ${w}s (${h} times) or multiply ${w} × ${h}.`,
      ],
      solutionSteps: [
        `Count the grid dimensions: ${w} squares wide and ${h} squares tall.`,
        `Multiply rows by columns: ${w} × ${h} = ${ans} ${areaUnit}.`,
      ],
      diagram: {
        kind: 'rectangle',
        width: w,
        height: h,
        unit,
        isSquare: w === h,
        showGridUnits: true,
        highlightMode: 'area',
      },
    };
  }

  if (gradeBand === '3-4') {
    const variant = pick(['rectangle', 'rightTriangle', 'missingSideArea'] as const);
    if (variant === 'rectangle') {
      const w = randInt(5, 13);
      const h = randInt(3, 10);
      const ans = w * h;
      return {
        id: makeId(),
        topic: 'area',
        subtopic: 'Rectangle Area',
        gradeBand,
        unit,
        prompt: `Calculate the area of a rectangle that is ${w} ${unit} long and ${h} ${unit} wide.`,
        answerKind: 'number',
        correctAnswer: String(ans),
        numericAnswer: ans,
        answerUnit: areaUnit,
        choices: buildNumericChoices(ans, [2 * (w + h), w + h, ans + h, ans - w]),
        formula: 'A = l × w',
        hints: [
          'Multiply the length by the width to find the area of a rectangle.',
          `Compute ${w} × ${h}.`,
        ],
        solutionSteps: [
          `Use the rectangle area formula: Area = length × width.`,
          `Multiply: ${w} × ${h} = ${ans} ${areaUnit}.`,
        ],
        diagram: {
          kind: 'rectangle',
          width: w,
          height: h,
          unit,
          isSquare: w === h,
          showGridUnits: w <= 10 && h <= 8,
          highlightMode: 'area',
        },
      };
    }

    if (variant === 'rightTriangle') {
      const b = randInt(4, 12);
      const h = b % 2 === 0 ? randInt(3, 10) : randInt(2, 5) * 2;
      const ans = (b * h) / 2;
      return {
        id: makeId(),
        topic: 'area',
        subtopic: 'Right Triangle Area',
        gradeBand,
        unit,
        prompt: `Find the area of this right triangle with a base of ${b} ${unit} and a height of ${h} ${unit}.`,
        answerKind: 'number',
        correctAnswer: String(ans),
        numericAnswer: ans,
        answerUnit: areaUnit,
        choices: buildNumericChoices(ans, [b * h, b + h, ans + b, ans - 2]),
        formula: 'A = ½ × base × height',
        hints: [
          'A right triangle is exactly half of a rectangle with the same base and height.',
          `Multiply ${b} × ${h} = ${b * h}, then divide by 2.`,
        ],
        solutionSteps: [
          `Find the area of the full rectangle: ${b} × ${h} = ${b * h} ${areaUnit}.`,
          `Take half for the triangle: ${b * h} ÷ 2 = ${ans} ${areaUnit}.`,
        ],
        diagram: {
          kind: 'triangle',
          variant: 'right',
          base: b,
          height: h,
          sideA: h,
          sideB: Math.round(Math.hypot(b, h) * 10) / 10,
          sideC: b,
          unit,
          highlightMode: 'area',
        },
      };
    }

    const w = randInt(5, 12);
    const h = randInt(3, 9);
    const area = w * h;
    return {
      id: makeId(),
      topic: 'area',
      subtopic: 'Missing Side from Area',
      gradeBand,
      unit,
      prompt: `A rectangle has an area of ${area} ${areaUnit} and a length of ${w} ${unit}. What is its width (w)?`,
      answerKind: 'number',
      correctAnswer: String(h),
      numericAnswer: h,
      answerUnit: unit,
      choices: buildNumericChoices(h, [area - w, Math.round(area / 2), h + 2, h + 3]),
      formula: 'w = Area ÷ l',
      hints: [
        'Since Area = length × width, divide the area by the known length to find the width.',
        `Calculate ${area} ÷ ${w}.`,
      ],
      solutionSteps: [
        `Write the area equation: ${w} × w = ${area}.`,
        `Divide both sides by ${w}: w = ${area} ÷ ${w} = ${h} ${unit}.`,
      ],
      diagram: {
        kind: 'rectangle',
        width: w,
        height: h,
        unit,
        isSquare: false,
        showGridUnits: false,
        unknownSide: 'height',
        highlightMode: 'area',
      },
    };
  }

  // Grades 5-6: Triangle with altitude, Parallelogram, Trapezoid, or L-Shape
  const variant = pick(['altitudeTriangle', 'parallelogram', 'trapezoid', 'lShape'] as const);
  if (variant === 'altitudeTriangle') {
    const base = randInt(6, 16);
    const height = base % 2 === 0 ? randInt(4, 12) : randInt(2, 6) * 2;
    const ans = (base * height) / 2;
    return {
      id: makeId(),
      topic: 'area',
      subtopic: 'Triangle Area (Base & Height)',
      gradeBand,
      unit,
      prompt: `Find the area of this triangle with a base of ${base} ${unit} and a perpendicular height of ${height} ${unit}.`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: areaUnit,
      choices: buildNumericChoices(ans, [base * height, base + height, ans + base, ans / 2]),
      formula: 'A = ½ × b × h',
      hints: [
        'Always use the perpendicular height (marked with the right-angle square) together with the base.',
        `Substitute b = ${base} and h = ${height} into A = ½ × b × h.`,
      ],
      solutionSteps: [
        `Multiply base × height: ${base} × ${height} = ${base * height}.`,
        `Divide by 2: ${base * height} ÷ 2 = ${ans} ${areaUnit}.`,
      ],
      diagram: {
        kind: 'triangle',
        variant: 'altitude',
        base,
        height,
        sideA: height,
        sideB: height,
        sideC: base,
        unit,
        showAltitude: true,
        highlightMode: 'area',
      },
    };
  }

  if (variant === 'parallelogram') {
    const base = randInt(7, 16);
    const height = randInt(4, 10);
    const slant = height + randInt(1, 3);
    const ans = base * height;
    return {
      id: makeId(),
      topic: 'area',
      subtopic: 'Parallelogram Area',
      gradeBand,
      unit,
      prompt: `Find the area of this parallelogram. Notice both the slanted side (${slant} ${unit}) and the perpendicular height (${height} ${unit}) are shown.`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: areaUnit,
      choices: buildNumericChoices(ans, [base * slant, (base * height) / 2, 2 * (base + slant), ans + base]),
      formula: 'A = b × h',
      hints: [
        'For area, multiply the base by the perpendicular height—not the slanted side.',
        `Multiply base (${base} ${unit}) × height (${height} ${unit}).`,
      ],
      solutionSteps: [
        `Identify the base (${base} ${unit}) and perpendicular height (${height} ${unit}).`,
        `Compute Area = ${base} × ${height} = ${ans} ${areaUnit}.`,
      ],
      diagram: {
        kind: 'parallelogram',
        base,
        height,
        slant,
        unit,
        highlightMode: 'area',
      },
    };
  }

  if (variant === 'trapezoid') {
    const topBase = randInt(4, 10);
    const bottomBase = topBase + randInt(4, 10);
    const sum = topBase + bottomBase;
    const height = sum % 2 === 0 ? randInt(4, 10) : randInt(2, 5) * 2;
    const ans = (sum * height) / 2;
    return {
      id: makeId(),
      topic: 'area',
      subtopic: 'Trapezoid Area',
      gradeBand,
      unit,
      prompt: `Find the area of this trapezoid with parallel bases of ${topBase} ${unit} and ${bottomBase} ${unit}, and a height of ${height} ${unit}.`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: areaUnit,
      choices: buildNumericChoices(ans, [sum * height, bottomBase * height, topBase * height, ans + height]),
      formula: 'A = ½ × (b₁ + b₂) × h',
      hints: [
        'Average the two parallel bases first, then multiply by the height.',
        `Add the bases: ${topBase} + ${bottomBase} = ${sum}. Then compute ½ × ${sum} × ${height}.`,
      ],
      solutionSteps: [
        `Add the two parallel bases: ${topBase} + ${bottomBase} = ${sum} ${unit}.`,
        `Multiply by the height: ${sum} × ${height} = ${sum * height}.`,
        `Divide by 2: ${sum * height} ÷ 2 = ${ans} ${areaUnit}.`,
      ],
      diagram: {
        kind: 'trapezoid',
        topBase,
        bottomBase,
        height,
        unit,
        highlightMode: 'area',
      },
    };
  }

  // L-Shape Area
  const totalW = randInt(9, 15);
  const totalH = randInt(8, 13);
  const cutW = randInt(3, totalW - 4);
  const cutH = randInt(3, totalH - 4);
  const ans = totalW * totalH - cutW * cutH;
  const topW = totalW - cutW;
  const bottomH = totalH - cutH;
  return {
    id: makeId(),
    topic: 'area',
    subtopic: 'Composite L-Shape Area',
    gradeBand,
    unit,
    prompt: `Find the total area of this L-shaped figure by splitting it into two rectangles (or subtracting the missing corner).`,
    answerKind: 'number',
    correctAnswer: String(ans),
    numericAnswer: ans,
    answerUnit: areaUnit,
    choices: buildNumericChoices(ans, [
      totalW * totalH,
      2 * (totalW + totalH),
      ans + cutW * cutH / 2,
      topW * totalH + cutW * cutH,
    ]),
    formula: 'A = (W × H) − (cutW × cutH)',
    hints: [
      `Split the L-shape horizontally into a top rectangle (${topW} × ${cutH}) and a bottom rectangle (${totalW} × ${bottomH}).`,
      `Compute (${topW} × ${cutH}) + (${totalW} × ${bottomH}), or subtract the missing ${cutW} × ${cutH} corner from ${totalW} × ${totalH}.`,
    ],
    solutionSteps: [
      `Method 1 (Split): Top rectangle = ${topW} × ${cutH} = ${topW * cutH} ${areaUnit}. Bottom rectangle = ${totalW} × ${bottomH} = ${totalW * bottomH} ${areaUnit}.`,
      `Add both parts: ${topW * cutH} + ${totalW * bottomH} = ${ans} ${areaUnit}.`,
      `Check (Subtract corner): (${totalW} × ${totalH}) − (${cutW} × ${cutH}) = ${totalW * totalH} − ${cutW * cutH} = ${ans} ${areaUnit}.`,
    ],
    diagram: {
      kind: 'lShape',
      totalW,
      totalH,
      cutW,
      cutH,
      unit,
      highlightMode: 'area',
    },
  };
}

// ============================================================================
// 3. ANGLES GENERATORS
// ============================================================================
function generateAnglesProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  if (gradeBand === '1-2') {
    const type = pick(['Acute', 'Right', 'Obtuse', 'Straight'] as const);
    let degrees = 90;
    if (type === 'Acute') degrees = pick([30, 40, 45, 55, 65, 75]);
    else if (type === 'Right') degrees = 90;
    else if (type === 'Obtuse') degrees = pick([110, 120, 130, 145, 155]);
    else degrees = 180;

    return {
      id: makeId(),
      topic: 'angles',
      subtopic: 'Classify the Angle',
      gradeBand,
      unit,
      prompt: `Look closely at this ${degrees}° angle. Which type of angle is it?`,
      answerKind: 'choice',
      correctAnswer: type,
      choices: ['Acute', 'Right', 'Obtuse', 'Straight'],
      formula: 'Acute < 90° · Right = 90° · 90° < Obtuse < 180° · Straight = 180°',
      hints: [
        'Compare the opening to the square corner of a sheet of paper (90°).',
        degrees < 90
          ? 'This angle is narrower (smaller) than a 90° right angle.'
          : degrees === 90
          ? 'This angle forms an exact square corner of 90°.'
          : degrees === 180
          ? 'The two rays point in opposite directions to form a flat straight line.'
          : 'This angle opens wider than a 90° right angle, but is less than a flat 180° line.',
      ],
      solutionSteps: [
        `A right angle is 90° and a straight line is 180°.`,
        `Since ${degrees}° is ${
          type === 'Acute'
            ? 'less than 90°'
            : type === 'Right'
            ? 'exactly 90°'
            : type === 'Obtuse'
            ? 'between 90° and 180°'
            : 'exactly 180°'
        }, this is a ${type} angle.`,
      ],
      diagram: {
        kind: 'singleAngle',
        degrees,
      },
    };
  }

  if (gradeBand === '3-4') {
    const mode = pick(['complementary', 'supplementary'] as const);
    const total = mode === 'complementary' ? 90 : 180;
    const known = mode === 'complementary' ? randInt(20, 70) : randInt(35, 145);
    const unknown = total - known;

    return {
      id: makeId(),
      topic: 'angles',
      subtopic: mode === 'complementary' ? 'Complementary Angles (90°)' : 'Angles on a Straight Line (180°)',
      gradeBand,
      unit,
      prompt:
        mode === 'complementary'
          ? `These two angles form a 90° right angle together. One angle measures ${known}°. Find the missing angle x.`
          : `These two angles lie on a straight line (180°). One angle measures ${known}°. Find the missing angle x.`,
      answerKind: 'number',
      correctAnswer: String(unknown),
      numericAnswer: unknown,
      answerUnit: '°',
      choices: buildNumericChoices(unknown, [known, total - known + 10, Math.abs(90 - known) || 45, unknown - 10]),
      formula: mode === 'complementary' ? 'x + known = 90°' : 'x + known = 180°',
      hints: [
        mode === 'complementary'
          ? 'A right angle adds up to 90°.'
          : 'Angles along a straight line always add up to 180°.',
        `Subtract the known angle from ${total}°: x = ${total} − ${known}.`,
      ],
      solutionSteps: [
        `The two angles combine to make ${total}°.`,
        `Subtract: ${total}° − ${known}° = ${unknown}°.`,
      ],
      diagram: {
        kind: 'anglePair',
        mode,
        knownAngle: known,
        unknownAngle: unknown,
      },
    };
  }

  // Grades 5-6: Missing interior angle of a triangle
  const angleA = randInt(35, 75);
  const angleB = randInt(35, 80);
  const angleC = 180 - angleA - angleB;
  const angles: [number, number, number] = [angleA, angleB, angleC];
  const unknownIdx = pick([0, 1, 2]);
  const knownAngles = angles.filter((_, i) => i !== unknownIdx);
  const ans = angles[unknownIdx];

  return {
    id: makeId(),
    topic: 'angles',
    subtopic: 'Triangle Angle Sum',
    gradeBand,
    unit,
    prompt: `Two interior angles of this triangle measure ${knownAngles[0]}° and ${knownAngles[1]}°. Find the missing angle x.`,
    answerKind: 'number',
    correctAnswer: String(ans),
    numericAnswer: ans,
    answerUnit: '°',
    choices: buildNumericChoices(ans, [
      knownAngles[0] + knownAngles[1],
      Math.abs(90 - ans) + 15,
      ans + 10,
      ans - 10,
    ]),
    formula: '∠A + ∠B + ∠C = 180°',
    hints: [
      'The three interior angles of every triangle always add up to 180°.',
      `Add the two known angles (${knownAngles[0]}° + ${knownAngles[1]}° = ${knownAngles[0] + knownAngles[1]}°), then subtract from 180°.`,
    ],
    solutionSteps: [
      `Add the two given angles: ${knownAngles[0]}° + ${knownAngles[1]}° = ${knownAngles[0] + knownAngles[1]}°.`,
      `Subtract from 180°: 180° − ${knownAngles[0] + knownAngles[1]}° = ${ans}°.`,
    ],
    diagram: {
      kind: 'triangle',
      variant: 'scalene',
      base: 10,
      sideA: 8,
      sideB: 9,
      sideC: 10,
      unit,
      angles,
      unknownAngleIndex: unknownIdx,
      highlightMode: 'angles',
    },
  };
}

// ============================================================================
// 4. SHAPES & SYMMETRY GENERATORS
// ============================================================================
function generateShapesProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  if (gradeBand === '1-2') {
    const poly = pick([
      { sides: 3, name: 'Triangle' },
      { sides: 4, name: 'Square' },
      { sides: 5, name: 'Pentagon' },
      { sides: 6, name: 'Hexagon' },
      { sides: 8, name: 'Octagon' },
    ]);
    const askCount = Math.random() < 0.5;
    if (askCount) {
      return {
        id: makeId(),
        topic: 'shapes',
        subtopic: 'Counting Sides & Vertices',
        gradeBand,
        unit,
        prompt: `How many sides (and corners) does this ${poly.name.toLowerCase()} have?`,
        answerKind: 'number',
        correctAnswer: String(poly.sides),
        numericAnswer: poly.sides,
        answerUnit: 'sides',
        choices: buildNumericChoices(poly.sides, [poly.sides - 1, poly.sides + 1, poly.sides + 2]),
        formula: `${poly.name} = ${poly.sides} sides, ${poly.sides} vertices`,
        hints: [
          'Count each straight edge around the outside carefully, starting at the top.',
          `A ${poly.name.toLowerCase()} always has the same number of sides as corners.`,
        ],
        solutionSteps: [
          `Trace around the perimeter edge by edge.`,
          `This ${poly.name.toLowerCase()} has ${poly.sides} sides and ${poly.sides} vertices.`,
        ],
        diagram: {
          kind: 'regularPolygon',
          sides: poly.sides,
          sideLength: 5,
          unit,
          name: poly.name.toLowerCase(),
          showSideLength: false,
          highlightMode: 'properties',
        },
      };
    }

    const allNames = ['Triangle', 'Square', 'Pentagon', 'Hexagon', 'Octagon'];
    const distractors = shuffle(allNames.filter((n) => n !== poly.name)).slice(0, 3);
    return {
      id: makeId(),
      topic: 'shapes',
      subtopic: 'Polygon Identification',
      gradeBand,
      unit,
      prompt: `Count the sides of this polygon. What is the name of this shape?`,
      answerKind: 'choice',
      correctAnswer: poly.name,
      choices: shuffle([poly.name, ...distractors]),
      formula: '3: Triangle · 4: Square · 5: Pentagon · 6: Hexagon · 8: Octagon',
      hints: [
        'Start by counting how many straight sides the polygon has.',
        `This polygon has ${poly.sides} equal sides.`,
      ],
      solutionSteps: [
        `Count the straight sides: there are ${poly.sides} sides.`,
        `A ${poly.sides}-sided regular polygon is called a ${poly.name}.`,
      ],
      diagram: {
        kind: 'regularPolygon',
        sides: poly.sides,
        sideLength: 5,
        unit,
        name: poly.name.toLowerCase(),
        showSideLength: false,
        highlightMode: 'properties',
      },
    };
  }

  if (gradeBand === '3-4') {
    const mode = pick(['symmetry', 'classifyTriangle'] as const);
    if (mode === 'symmetry') {
      const shape = pick([
        { kind: 'rectangle' as const, name: 'non-square rectangle', lines: 2 },
        { kind: 'square' as const, name: 'square', lines: 4 },
        { kind: 'pentagon' as const, name: 'regular pentagon', lines: 5 },
        { kind: 'hexagon' as const, name: 'regular hexagon', lines: 6 },
      ]);

      const diagram =
        shape.kind === 'rectangle'
          ? {
              kind: 'rectangle' as const,
              width: 10,
              height: 6,
              unit,
              isSquare: false,
              showGridUnits: false,
              highlightMode: 'symmetry' as const,
            }
          : shape.kind === 'square'
          ? {
              kind: 'rectangle' as const,
              width: 7,
              height: 7,
              unit,
              isSquare: true,
              showGridUnits: false,
              highlightMode: 'symmetry' as const,
            }
          : {
              kind: 'regularPolygon' as const,
              sides: shape.kind === 'pentagon' ? 5 : 6,
              sideLength: 6,
              unit,
              name: shape.name,
              showSideLength: false,
              highlightMode: 'symmetry' as const,
            };

      return {
        id: makeId(),
        topic: 'shapes',
        subtopic: 'Lines of Symmetry',
        gradeBand,
        unit,
        prompt: `How many lines of mirror symmetry does this ${shape.name} have?`,
        answerKind: 'number',
        correctAnswer: String(shape.lines),
        numericAnswer: shape.lines,
        answerUnit: 'lines',
        choices: buildNumericChoices(shape.lines, [1, 2, 3, 4, 6]),
        formula: 'A line of symmetry folds a shape into two identical halves',
        hints: [
          'Imagine folding the shape along a straight line so both halves match up perfectly.',
          shape.kind === 'rectangle'
            ? 'Careful! Folding a non-square rectangle along a diagonal does NOT match the corners—only horizontal and vertical folds work.'
            : `Regular polygons with n equal sides always have n lines of symmetry.`,
        ],
        solutionSteps: [
          shape.kind === 'rectangle'
            ? 'A non-square rectangle folds evenly vertically down the middle and horizontally across the middle (diagonals do not align).'
            : `Check folds through opposite vertices and midpoints of opposite edges.`,
          `Total lines of symmetry = ${shape.lines}.`,
        ],
        diagram,
      };
    }

    // Classify triangle by sides
    const triType = pick(['Equilateral', 'Isosceles', 'Scalene'] as const);
    let sideA = 6;
    let sideB = 6;
    let sideC = 6;
    if (triType === 'Equilateral') {
      sideA = sideB = sideC = randInt(5, 11);
    } else if (triType === 'Isosceles') {
      sideA = sideB = randInt(6, 11);
      sideC = randInt(4, sideA - 1);
    } else {
      sideA = randInt(5, 8);
      sideB = sideA + randInt(2, 3);
      sideC = sideB + randInt(2, 3);
    }

    return {
      id: makeId(),
      topic: 'shapes',
      subtopic: 'Classify Triangle by Sides',
      gradeBand,
      unit,
      prompt: `Look at the side lengths of this triangle (${sideA} ${unit}, ${sideB} ${unit}, and ${sideC} ${unit}). How is this triangle classified by its sides?`,
      answerKind: 'choice',
      correctAnswer: triType,
      choices: ['Equilateral', 'Isosceles', 'Scalene', 'Right'],
      formula: 'Equilateral: 3 equal · Isosceles: 2 equal · Scalene: 0 equal',
      hints: [
        'Compare the three side lengths to see how many sides are equal.',
        triType === 'Equilateral'
          ? 'All three sides have the exact same measurement.'
          : triType === 'Isosceles'
          ? 'Exactly two sides have the same length.'
          : 'All three sides have different lengths.',
      ],
      solutionSteps: [
        `Compare the sides: ${sideA} ${unit}, ${sideB} ${unit}, ${sideC} ${unit}.`,
        `${
          triType === 'Equilateral'
            ? 'All 3 sides are equal, so it is an Equilateral triangle.'
            : triType === 'Isosceles'
            ? 'Exactly 2 sides are equal, so it is an Isosceles triangle.'
            : 'No two sides are equal, so it is a Scalene triangle.'
        }`,
      ],
      diagram: {
        kind: 'triangle',
        variant: triType.toLowerCase() as 'equilateral' | 'isosceles' | 'scalene',
        base: sideC,
        sideA,
        sideB,
        sideC,
        unit,
        highlightMode: 'classify',
      },
    };
  }

  // Grades 5-6: Sum of interior angles of polygon
  const poly = pick([
    { sides: 4, name: 'quadrilateral', sum: 360 },
    { sides: 5, name: 'pentagon', sum: 540 },
    { sides: 6, name: 'hexagon', sum: 720 },
  ]);
  const singleAngle = poly.sum / poly.sides;
  return {
    id: makeId(),
    topic: 'shapes',
    subtopic: 'Polygon Interior Angle Sum',
    gradeBand,
    unit,
    prompt: `A regular ${poly.name} has ${poly.sides} sides. What is the sum of all its interior angles?`,
    answerKind: 'number',
    correctAnswer: String(poly.sum),
    numericAnswer: poly.sum,
    answerUnit: '°',
    choices: buildNumericChoices(poly.sum, [180, 360, 540, 720, 900]),
    formula: 'Sum = (n − 2) × 180°',
    hints: [
      `Draw diagonals from one corner to split the ${poly.name} into triangles. You get (${poly.sides} − 2) = ${poly.sides - 2} triangles.`,
      `Each triangle has 180°, so multiply ${poly.sides - 2} × 180°.`,
    ],
    solutionSteps: [
      `Number of triangles inside a ${poly.sides}-sided polygon: ${poly.sides} − 2 = ${poly.sides - 2}.`,
      `Multiply by 180°: ${poly.sides - 2} × 180° = ${poly.sum}° (each angle is ${singleAngle}°).`,
    ],
    diagram: {
      kind: 'regularPolygon',
      sides: poly.sides,
      sideLength: 6,
      unit,
      name: `regular ${poly.name}`,
      showSideLength: false,
      highlightMode: 'properties',
    },
  };
}

// ============================================================================
// 5. CIRCLES GENERATORS
// ============================================================================
function generateCirclesProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  if (gradeBand === '1-2' || gradeBand === '3-4') {
    const askDiameter = Math.random() < 0.5;
    const radius = randInt(gradeBand === '1-2' ? 2 : 4, gradeBand === '1-2' ? 8 : 14);
    const diameter = radius * 2;

    if (askDiameter) {
      return {
        id: makeId(),
        topic: 'circles',
        subtopic: 'Radius to Diameter',
        gradeBand,
        unit,
        prompt: `This circle has a radius of ${radius} ${unit}. What is its diameter?`,
        answerKind: 'number',
        correctAnswer: String(diameter),
        numericAnswer: diameter,
        answerUnit: unit,
        choices: buildNumericChoices(diameter, [radius, radius + 2, radius * 3, Math.max(1, Math.floor(radius / 2))]),
        formula: 'd = 2 × r',
        hints: [
          'The diameter goes all the way across the circle through the center—it is twice as long as the radius.',
          `Multiply the radius (${radius} ${unit}) by 2.`,
        ],
        solutionSteps: [
          `Given radius r = ${radius} ${unit}.`,
          `Double the radius: d = 2 × ${radius} = ${diameter} ${unit}.`,
        ],
        diagram: {
          kind: 'circle',
          radius,
          unit,
          showMeasure: 'radius',
          highlightMode: 'diameter',
        },
      };
    }

    return {
      id: makeId(),
      topic: 'circles',
      subtopic: 'Diameter to Radius',
      gradeBand,
      unit,
      prompt: `The diameter of this circle is ${diameter} ${unit}. What is its radius?`,
      answerKind: 'number',
      correctAnswer: String(radius),
      numericAnswer: radius,
      answerUnit: unit,
      choices: buildNumericChoices(radius, [diameter, diameter * 2, radius + 2, Math.max(1, radius - 2)]),
      formula: 'r = d ÷ 2',
      hints: [
        'The radius goes from the center to the edge—it is exactly half of the diameter.',
        `Divide the diameter (${diameter} ${unit}) by 2.`,
      ],
      solutionSteps: [
        `Given diameter d = ${diameter} ${unit}.`,
        `Divide by 2: r = ${diameter} ÷ 2 = ${radius} ${unit}.`,
      ],
      diagram: {
        kind: 'circle',
        radius,
        unit,
        showMeasure: 'diameter',
        highlightMode: 'radius',
      },
    };
  }

  // Grades 5-6: Circumference or Area using pi ≈ 3.14
  const mode = pick(['circumference', 'area'] as const);
  const radius = randInt(3, 10);
  const diameter = radius * 2;

  if (mode === 'circumference') {
    const ans = Number((3.14 * diameter).toFixed(2));
    return {
      id: makeId(),
      topic: 'circles',
      subtopic: 'Circle Circumference',
      gradeBand,
      unit,
      prompt: `Find the circumference of this circle with a diameter of ${diameter} ${unit}. Use π ≈ 3.14.`,
      answerKind: 'number',
      correctAnswer: formatNum(ans),
      numericAnswer: ans,
      answerUnit: unit,
      choices: buildNumericChoices(ans, [
        Number((3.14 * radius).toFixed(2)),
        Number((3.14 * radius * radius).toFixed(2)),
        Number((ans + 3.14).toFixed(2)),
      ]),
      formula: 'C = π × d ≈ 3.14 × d',
      hints: [
        'Circumference is the distance around the circle. Multiply π (3.14) by the diameter.',
        `Calculate 3.14 × ${diameter}.`,
      ],
      solutionSteps: [
        `Use the circumference formula C = π × d with d = ${diameter} ${unit}.`,
        `Multiply: 3.14 × ${diameter} = ${formatNum(ans)} ${unit}.`,
      ],
      diagram: {
        kind: 'circle',
        radius,
        unit,
        showMeasure: 'diameter',
        highlightMode: 'circumference',
      },
    };
  }

  const ans = Number((3.14 * radius * radius).toFixed(2));
  const areaUnit = `${unit}²`;
  return {
    id: makeId(),
    topic: 'circles',
    subtopic: 'Circle Area',
    gradeBand,
    unit,
    prompt: `Find the area of this circle with a radius of ${radius} ${unit}. Use π ≈ 3.14.`,
    answerKind: 'number',
    correctAnswer: formatNum(ans),
    numericAnswer: ans,
    answerUnit: areaUnit,
    choices: buildNumericChoices(ans, [
      Number((3.14 * diameter).toFixed(2)),
      Number((3.14 * radius).toFixed(2)),
      Number((3.14 * (radius + 1) * (radius + 1)).toFixed(2)),
    ]),
    formula: 'A = π × r² ≈ 3.14 × r × r',
    hints: [
      'Square the radius first (multiply r × r), then multiply by 3.14.',
      `Compute ${radius} × ${radius} = ${radius * radius}, then multiply by 3.14.`,
    ],
    solutionSteps: [
      `Square the radius: r² = ${radius} × ${radius} = ${radius * radius}.`,
      `Multiply by π ≈ 3.14: 3.14 × ${radius * radius} = ${formatNum(ans)} ${areaUnit}.`,
    ],
    diagram: {
      kind: 'circle',
      radius,
      unit,
      showMeasure: 'radius',
      highlightMode: 'area',
    },
  };
}

// ============================================================================
// 6. 3D VOLUME GENERATORS
// ============================================================================
function generateVolumeProblem(gradeBand: GradeBand, unit: Unit): GeometryProblem {
  const volUnit = `${unit}³`;

  if (gradeBand === '1-2') {
    const length = randInt(2, 4);
    const width = randInt(2, 3);
    const height = randInt(1, 3);
    const ans = length * width * height;

    return {
      id: makeId(),
      topic: 'volume',
      subtopic: 'Counting Unit Cubes',
      gradeBand,
      unit,
      prompt: `This rectangular block is built from 1-${unit} unit cubes (${length} long, ${width} wide, and ${height} high). How many cubes make up the whole block?`,
      answerKind: 'number',
      correctAnswer: String(ans),
      numericAnswer: ans,
      answerUnit: 'cubes',
      choices: buildNumericChoices(ans, [length * width, length + width + height, ans + length, Math.max(1, ans - width)]),
      formula: 'Cubes = (cubes in one layer) × layers',
      hints: [
        `First count how many cubes are in one flat layer: ${length} × ${width} = ${length * width} cubes.`,
        `There are ${height} layers stacked up, so multiply ${length * width} × ${height}.`,
      ],
      solutionSteps: [
        `Cubes in the bottom layer: ${length} × ${width} = ${length * width}.`,
        `Multiply by ${height} layers: ${length * width} × ${height} = ${ans} unit cubes.`,
      ],
      diagram: {
        kind: 'prism',
        length,
        width,
        height,
        unit,
        showUnitCubes: true,
      },
    };
  }

  const length = gradeBand === '3-4' ? randInt(3, 6) : randInt(5, 12);
  const width = gradeBand === '3-4' ? randInt(2, 5) : randInt(3, 8);
  const height = gradeBand === '3-4' ? randInt(2, 4) : randInt(3, 9);
  const ans = length * width * height;

  return {
    id: makeId(),
    topic: 'volume',
    subtopic: 'Rectangular Prism Volume',
    gradeBand,
    unit,
    prompt: `Find the volume of this rectangular prism measuring ${length} ${unit} long, ${width} ${unit} wide, and ${height} ${unit} high.`,
    answerKind: 'number',
    correctAnswer: String(ans),
    numericAnswer: ans,
    answerUnit: volUnit,
    choices: buildNumericChoices(ans, [
      length + width + height,
      2 * (length * width + width * height + length * height),
      length * width,
      ans + length * width,
    ]),
    formula: 'V = l × w × h',
    hints: [
      'Volume measures the 3D space inside the box: multiply length × width × height.',
      `Find the base area first (${length} × ${width} = ${length * width}), then multiply by height (${height}).`,
    ],
    solutionSteps: [
      `Find the area of the rectangular base: ${length} × ${width} = ${length * width} ${unit}².`,
      `Multiply by the height: ${length * width} × ${height} = ${ans} ${volUnit}.`,
    ],
    diagram: {
      kind: 'prism',
      length,
      width,
      height,
      unit,
      showUnitCubes: gradeBand === '3-4' && length <= 5 && width <= 4 && height <= 4,
    },
  };
}

// ============================================================================
// PUBLIC API
// ============================================================================
export function generateProblem(
  topic: TopicId,
  gradeBand: GradeBand,
  unit: Unit
): GeometryProblem {
  const chosenTopic: ConcreteTopicId =
    topic === 'mixed' ? pick(CONCRETE_TOPICS) : topic;

  switch (chosenTopic) {
    case 'perimeter':
      return generatePerimeterProblem(gradeBand, unit);
    case 'area':
      return generateAreaProblem(gradeBand, unit);
    case 'angles':
      return generateAnglesProblem(gradeBand, unit);
    case 'shapes':
      return generateShapesProblem(gradeBand, unit);
    case 'circles':
      return generateCirclesProblem(gradeBand, unit);
    case 'volume':
      return generateVolumeProblem(gradeBand, unit);
  }
}

export function generateWorksheet(
  topics: ConcreteTopicId[],
  gradeBand: GradeBand,
  unit: Unit,
  count: number
): GeometryProblem[] {
  const pool = topics.length > 0 ? topics : CONCRETE_TOPICS;
  const problems: GeometryProblem[] = [];

  for (let i = 0; i < count; i++) {
    const topic = pool[i % pool.length];
    problems.push(generateProblem(topic, gradeBand, unit));
  }

  return shuffle(problems);
}

export function checkAnswer(problem: GeometryProblem, rawInput: string): boolean {
  const cleaned = rawInput.trim();
  if (!cleaned) return false;

  if (problem.answerKind === 'choice') {
    return cleaned.toLowerCase() === problem.correctAnswer.toLowerCase();
  }

  // Strip unit suffix or degree symbol if the student typed it
  const numericOnly = cleaned.replace(/[^\d.-]/g, '');
  const parsed = Number.parseFloat(numericOnly);
  if (Number.isNaN(parsed) || problem.numericAnswer === undefined) {
    return cleaned.toLowerCase() === problem.correctAnswer.toLowerCase();
  }

  // Allow tiny tolerance for decimal pi answers (e.g., 3.14 vs Math.PI rounding)
  const tolerance = Number.isInteger(problem.numericAnswer) ? 0.001 : 0.15;
  return Math.abs(parsed - problem.numericAnswer) <= tolerance;
}

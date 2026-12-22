export type ConcreteTopicId =
  | 'perimeter'
  | 'area'
  | 'angles'
  | 'shapes'
  | 'circles'
  | 'volume';

export type TopicId = 'mixed' | ConcreteTopicId;

export type GradeBand = '1-2' | '3-4' | '5-6';

export type Unit = 'cm' | 'in' | 'm' | 'ft';

export type AnswerKind = 'number' | 'choice';

export type DiagramSpec =
  | {
      kind: 'rectangle';
      width: number;
      height: number;
      unit: Unit;
      isSquare: boolean;
      showGridUnits: boolean;
      unknownSide?: 'width' | 'height';
      highlightMode: 'perimeter' | 'area' | 'symmetry';
    }
  | {
      kind: 'triangle';
      variant: 'right' | 'isosceles' | 'equilateral' | 'scalene' | 'altitude';
      base: number;
      height?: number;
      sideA: number;
      sideB: number;
      sideC: number;
      unit: Unit;
      showAltitude?: boolean;
      angles?: [number, number, number];
      unknownAngleIndex?: number;
      highlightMode: 'perimeter' | 'area' | 'angles' | 'classify';
    }
  | {
      kind: 'regularPolygon';
      sides: number;
      sideLength: number;
      unit: Unit;
      name: string;
      showSideLength: boolean;
      highlightMode: 'perimeter' | 'symmetry' | 'properties';
    }
  | {
      kind: 'parallelogram';
      base: number;
      height: number;
      slant: number;
      unit: Unit;
      highlightMode: 'area' | 'perimeter';
    }
  | {
      kind: 'trapezoid';
      topBase: number;
      bottomBase: number;
      height: number;
      unit: Unit;
      highlightMode: 'area';
    }
  | {
      kind: 'lShape';
      totalW: number;
      totalH: number;
      cutW: number;
      cutH: number;
      unit: Unit;
      highlightMode: 'perimeter' | 'area';
    }
  | {
      kind: 'singleAngle';
      degrees: number;
    }
  | {
      kind: 'anglePair';
      mode: 'supplementary' | 'complementary';
      knownAngle: number;
      unknownAngle: number;
    }
  | {
      kind: 'circle';
      radius: number;
      unit: Unit;
      showMeasure: 'radius' | 'diameter';
      highlightMode: 'radius' | 'diameter' | 'circumference' | 'area';
    }
  | {
      kind: 'prism';
      length: number;
      width: number;
      height: number;
      unit: Unit;
      showUnitCubes: boolean;
    };

export interface GeometryProblem {
  id: string;
  topic: ConcreteTopicId;
  subtopic: string;
  gradeBand: GradeBand;
  unit: Unit;
  prompt: string;
  answerKind: AnswerKind;
  correctAnswer: string;
  numericAnswer?: number;
  answerUnit?: string;
  choices: string[];
  formula: string;
  hints: [string, string];
  solutionSteps: string[];
  diagram: DiagramSpec;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  problem: GeometryProblem;
  userAnswer: string;
  isCorrect: boolean;
  hintsUsed: number;
}

export const TOPIC_LABELS: Record<TopicId, string> = {
  mixed: 'All Topics',
  perimeter: 'Perimeter',
  area: 'Area',
  angles: 'Angles',
  shapes: 'Shapes & Symmetry',
  circles: 'Circles',
  volume: '3D Volume',
};

export const GRADE_LABELS: Record<GradeBand, string> = {
  '1-2': 'Grades 1–2',
  '3-4': 'Grades 3–4',
  '5-6': 'Grades 5–6',
};

export const CONCRETE_TOPICS: ConcreteTopicId[] = [
  'perimeter',
  'area',
  'angles',
  'shapes',
  'circles',
  'volume',
];

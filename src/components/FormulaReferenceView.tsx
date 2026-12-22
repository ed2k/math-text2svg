import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ConcreteTopicId, DiagramSpec } from '../types/geometry';
import { GeometryCanvas } from './GeometryCanvas';

interface FormulaReferenceViewProps {
  onPracticeTopic: (topic: ConcreteTopicId) => void;
}

interface FormulaCard {
  topic: ConcreteTopicId;
  title: string;
  formula: string;
  summary: string;
  example: string;
  diagram: DiagramSpec;
}

const REFERENCE_CARDS: FormulaCard[] = [
  {
    topic: 'perimeter',
    title: 'Rectangle & Polygon Perimeter',
    formula: 'P = 2 × (l + w)',
    summary:
      'Perimeter measures the total distance around the outer boundary of any closed 2D shape. Add the lengths of every outer side.',
    example: 'For a 9 cm × 5 cm rectangle: P = 2 × (9 + 5) = 28 cm.',
    diagram: {
      kind: 'rectangle',
      width: 9,
      height: 5,
      unit: 'cm',
      isSquare: false,
      showGridUnits: false,
      highlightMode: 'perimeter',
    },
  },
  {
    topic: 'area',
    title: 'Rectangle & Triangle Area',
    formula: 'A = l × w   ·   A = ½ × b × h',
    summary:
      'Area counts the square units covering the inside of a shape. A triangle is always exactly half of a rectangle with the same base and perpendicular height.',
    example: 'Base 10 cm, height 6 cm triangle: A = ½ × 10 × 6 = 30 cm².',
    diagram: {
      kind: 'triangle',
      variant: 'altitude',
      base: 10,
      height: 6,
      sideA: 7,
      sideB: 8,
      sideC: 10,
      unit: 'cm',
      showAltitude: true,
      highlightMode: 'area',
    },
  },
  {
    topic: 'angles',
    title: 'Angle Sums & Straight Lines',
    formula: 'Straight Line = 180°   ·   Triangle Sum = 180°',
    summary:
      'Angles meeting along a straight line always add to 180°, right-angle pairs add to 90°, and the three interior angles of every triangle sum to 180°.',
    example: 'If two angles on a line are 125° and x°, then x = 180° − 125° = 55°.',
    diagram: {
      kind: 'anglePair',
      mode: 'supplementary',
      knownAngle: 125,
      unknownAngle: 55,
    },
  },
  {
    topic: 'shapes',
    title: 'Regular Polygons & Symmetry',
    formula: 'Lines of Symmetry (regular n-gon) = n',
    summary:
      'A regular polygon has all equal sides and equal angles. Each line of mirror symmetry folds the shape into two identical halves.',
    example: 'A regular hexagon has 6 equal sides and 6 lines of symmetry.',
    diagram: {
      kind: 'regularPolygon',
      sides: 6,
      sideLength: 5,
      unit: 'cm',
      name: 'regular hexagon',
      showSideLength: true,
      highlightMode: 'symmetry',
    },
  },
  {
    topic: 'circles',
    title: 'Radius, Diameter & Circumference',
    formula: 'd = 2 × r   ·   C ≈ 3.14 × d   ·   A ≈ 3.14 × r²',
    summary:
      'The diameter runs straight through the center from edge to edge, making it twice the radius. Use π ≈ 3.14 for circumference and area.',
    example: 'With r = 5 cm, d = 10 cm, C ≈ 31.4 cm, and A ≈ 78.5 cm².',
    diagram: {
      kind: 'circle',
      radius: 5,
      unit: 'cm',
      showMeasure: 'radius',
      highlightMode: 'diameter',
    },
  },
  {
    topic: 'volume',
    title: 'Rectangular Prism Volume',
    formula: 'V = l × w × h',
    summary:
      'Volume counts how many 1×1×1 unit cubes fit inside a 3D solid. Multiply the bottom layer area (l × w) by the number of layers (h).',
    example: 'A 4 cm × 3 cm × 2 cm prism holds 4 × 3 × 2 = 24 cm³.',
    diagram: {
      kind: 'prism',
      length: 4,
      width: 3,
      height: 2,
      unit: 'cm',
      showUnitCubes: true,
    },
  },
];

export const FormulaReferenceView: React.FC<FormulaReferenceViewProps> = ({
  onPracticeTopic,
}) => {
  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-display font-semibold text-slate-900">
          Elementary Geometry Reference
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          Visual guide to the core formulas and geometric relationships covered across Grades 1
          through 6. Select any topic to jump straight into interactive practice.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {REFERENCE_CARDS.map((card) => (
          <article
            key={card.topic}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="bg-slate-50/70 border-b border-slate-100 p-3">
                <GeometryCanvas
                  diagram={card.diagram}
                  showGrid={false}
                  visualHintLevel={1}
                  compact
                />
              </div>

              <div className="p-5 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">{card.title}</h2>
                <div className="font-mono text-xs font-medium text-blue-800 bg-blue-50/70 border border-blue-100 rounded-md px-3 py-2">
                  {card.formula}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{card.summary}</p>
                <p className="text-xs text-slate-500 font-mono leading-relaxed">{card.example}</p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onPracticeTopic(card.topic)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors"
              >
                <span>Practice {card.title.split(' ')[0]}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

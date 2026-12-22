export interface ScenePoint {
  x: number;
  y: number;
}

export type SceneElement =
  | {
      type: 'polygon';
      points: ScenePoint[];
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      dashed?: boolean;
    }
  | {
      type: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke?: string;
      strokeWidth?: number;
      dashed?: boolean;
      arrowStart?: boolean;
      arrowEnd?: boolean;
    }
  | {
      type: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      dashed?: boolean;
    }
  | {
      type: 'arc';
      cx: number;
      cy: number;
      r: number;
      startAngleDeg: number; // 0 = +x right, 90 = up (math standard CCW), converted cleanly on render
      endAngleDeg: number;
      sector?: boolean;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      type: 'rightAngle';
      vx: number;
      vy: number;
      dx1: number; // unit vector along leg 1 in SVG coords
      dy1: number;
      dx2: number; // unit vector along leg 2 in SVG coords
      dy2: number;
      size?: number;
      stroke?: string;
    }
  | {
      type: 'point';
      x: number;
      y: number;
      label?: string;
      labelOffsetX?: number;
      labelOffsetY?: number;
      color?: string;
    }
  | {
      type: 'label';
      x: number;
      y: number;
      text: string;
      accent?: boolean;
      fontSize?: number;
    }
  | {
      type: 'tickMark';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      count?: number;
      stroke?: string;
    };

export interface GeometrySvgScene {
  title: string;
  summary: string;
  question?: string;
  width: number;
  height: number;
  elements: SceneElement[];
}

export type DiagramStylePreset = 'blueprint' | 'textbook' | 'minimal';

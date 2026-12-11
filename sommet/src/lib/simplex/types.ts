import { Fraction } from './fraction';

export type ObjectiveType = 'max' | 'min';
export type ConstraintOp = '<=' | '>=' | '=';
export type InitMethod = 'auto' | 'two-phase' | 'big-m';

export interface ConstraintInput {
  coeffs: (number | string)[];
  op: ConstraintOp;
  rhs: number | string;
}

export interface ProblemInput {
  title?: string;
  objective: ObjectiveType;
  variableNames?: string[];
  objectiveCoeffs: (number | string)[];
  constraints: ConstraintInput[];
  initMethod?: InitMethod;
}

export interface StandardFormData {
  originalObjective: ObjectiveType;
  isMaxConverted: boolean;
  decisionVarCount: number;
  varNames: string[];
  slackVars: string[];
  excessVars: string[];
  artificialVars: string[];
  minObjectiveCoeffs: Fraction[]; // c^T dans min c^T x
  A: Fraction[][];
  b: Fraction[];
  usesArtificialVars: boolean;
  methodUsed: 'trivial' | 'two-phase' | 'big-m';
  bigMValue?: Fraction;
  equationsText: string[];
  equationsLatex: string[];
  objectiveText: string;
  objectiveLatex: string;
}

export interface SimplexIterationSnapshot {
  index: number;
  phase: 1 | 2;
  isOutOfCourseMethod: boolean;
  basicIndices: number[];
  nonBasicIndices: number[];
  basicNames: string[];
  nonBasicNames: string[];
  B: Fraction[][];
  BInv: Fraction[][];
  E: Fraction[][];
  bBar: Fraction[];
  reducedCosts: Fraction[]; // aligné sur nonBasicIndices
  fullReducedCosts: Fraction[]; // aligné sur toutes les variables actives
  tableauRows: Fraction[][]; // B^-1 * A_active
  zMin: Fraction;
  zDisplay: Fraction;
  enteringIndex: number | null;
  enteringName: string | null;
  P: Fraction[] | null; // B^-1 A_l
  ratios: (Fraction | null)[] | null; // null pour P_i <= 0 (non critique)
  leavingPos: number | null;
  leavingIndex: number | null;
  leavingName: string | null;
  pivotValue: Fraction | null;
  status: 'iterate' | 'optimal' | 'unbounded' | 'infeasible';
  isDegenerate: boolean;
  whyEnter: string;
  whyLeave: string;
  explanationQuick: string;
  explanationDetailed: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface GraphicalData2D {
  isFeasible: boolean;
  isBounded: boolean;
  feasiblePolygon: Point2D[];
  constraintsLines: {
    label: string;
    a: number;
    b: number;
    rhs: number;
    op: ConstraintOp;
  }[];
  pathPoints: {
    x: number;
    y: number;
    z: number;
    iteration: number;
    label: string;
  }[];
  optimalPoints: Point2D[];
  objectiveCoeffs: [number, number];
  objectiveType: ObjectiveType;
  maxBound: number;
}

export interface DualProblemData {
  objective: ObjectiveType;
  dualVarNames: string[];
  objectiveCoeffs: Fraction[];
  constraints: {
    coeffs: Fraction[];
    op: ConstraintOp;
    rhs: Fraction;
  }[];
  dualSolution: Fraction[] | null;
  dualOptimalZ: Fraction | null;
  isOutOfCourse: true;
}

export type SolutionStatus = 'optimal' | 'multiple' | 'unbounded' | 'infeasible';

export interface SimplexResult {
  status: SolutionStatus;
  isDegenerate: boolean;
  standardForm: StandardFormData;
  iterations: SimplexIterationSnapshot[];
  optimalValues: Record<string, Fraction>;
  optimalZMin: Fraction;
  optimalZ: Fraction;
  alternativeOptima?: {
    vertex1: Record<string, Fraction>;
    vertex2: Record<string, Fraction>;
    enteringName: string;
    description: string;
  };
  graphical2D?: GraphicalData2D;
  dual: DualProblemData;
  interpretation: string[];
}

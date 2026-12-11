import { Fraction } from './fraction';
import { GraphicalData2D, Point2D, ProblemInput, SimplexIterationSnapshot } from './types';

const EPS = 1e-9;

interface HalfPlane {
  a: number;
  b: number;
  rhs: number; // a*x + b*y <= rhs
}

function satisfiesAll(p: Point2D, planes: HalfPlane[]): boolean {
  if (p.x < -EPS || p.y < -EPS) return false;
  return planes.every((hp) => hp.a * p.x + hp.b * p.y <= hp.rhs + EPS);
}

function dedupePoints(pts: Point2D[]): Point2D[] {
  const out: Point2D[] = [];
  for (const p of pts) {
    if (!out.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6)) {
      out.push({ x: Math.abs(p.x) < 1e-9 ? 0 : p.x, y: Math.abs(p.y) < 1e-9 ? 0 : p.y });
    }
  }
  return out;
}

/**
 * Construit les données de résolution graphique 2D (polygone réalisable, droites,
 * trajectoire des sommets du simplexe).
 */
export function buildGraphical2D(
  input: ProblemInput,
  iterations: SimplexIterationSnapshot[],
  isUnbounded: boolean
): GraphicalData2D | undefined {
  if (input.objectiveCoeffs.length !== 2) return undefined;

  const planes: HalfPlane[] = [
    { a: -1, b: 0, rhs: 0 }, // x1 >= 0
    { a: 0, b: -1, rhs: 0 }, // x2 >= 0
  ];

  const constraintsLines = input.constraints.map((c, idx) => {
    const a = Fraction.from(c.coeffs[0]).toNumber();
    const b = Fraction.from(c.coeffs[1]).toNumber();
    const rhs = Fraction.from(c.rhs).toNumber();
    if (c.op === '<=' || c.op === '=') {
      planes.push({ a, b, rhs });
    }
    if (c.op === '>=' || c.op === '=') {
      planes.push({ a: -a, b: -b, rhs: -rhs });
    }
    return {
      label: `C${idx + 1}`,
      a,
      b,
      rhs,
      op: c.op,
    };
  });

  // Intersections de toutes les paires de droites
  const candidates: Point2D[] = [];
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      const p1 = planes[i];
      const p2 = planes[j];
      const det = p1.a * p2.b - p2.a * p1.b;
      if (Math.abs(det) < EPS) continue;
      const x = (p1.rhs * p2.b - p2.rhs * p1.b) / det;
      const y = (p1.a * p2.rhs - p2.a * p1.rhs) / det;
      if (satisfiesAll({ x, y }, planes)) {
        candidates.push({ x, y });
      }
    }
  }

  let vertices = dedupePoints(candidates);
  const isFeasible = vertices.length > 0;

  // Tri anti-horaire autour du centroïde
  if (vertices.length >= 3) {
    const cx = vertices.reduce((s, p) => s + p.x, 0) / vertices.length;
    const cy = vertices.reduce((s, p) => s + p.y, 0) / vertices.length;
    vertices.sort(
      (p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx)
    );
  }

  // Trajectoire du simplexe (Phase 2 ou itérations triviales)
  const p2Iters = iterations.filter((it) => it.phase === 2 || !it.isOutOfCourseMethod);
  const pathPoints = p2Iters.map((it) => {
    const xPos = it.basicIndices.indexOf(0);
    const yPos = it.basicIndices.indexOf(1);
    const x = xPos >= 0 ? it.bBar[xPos].toNumber() : 0;
    const y = yPos >= 0 ? it.bBar[yPos].toNumber() : 0;
    return {
      x,
      y,
      z: it.zDisplay.toNumber(),
      iteration: it.index,
      label: `Itér. ${it.index}`,
    };
  });

  const c1 = Fraction.from(input.objectiveCoeffs[0]).toNumber();
  const c2 = Fraction.from(input.objectiveCoeffs[1]).toNumber();

  let maxBound = 10;
  for (const v of vertices) {
    maxBound = Math.max(maxBound, v.x * 1.25, v.y * 1.25);
  }
  for (const pt of pathPoints) {
    maxBound = Math.max(maxBound, pt.x * 1.25, pt.y * 1.25);
  }
  for (const cl of constraintsLines) {
    if (Math.abs(cl.a) > EPS && cl.rhs / cl.a > 0) {
      maxBound = Math.max(maxBound, (cl.rhs / cl.a) * 1.15);
    }
    if (Math.abs(cl.b) > EPS && cl.rhs / cl.b > 0) {
      maxBound = Math.max(maxBound, (cl.rhs / cl.b) * 1.15);
    }
  }
  // Borne raisonnable si très grande
  maxBound = Math.ceil(Math.min(Math.max(maxBound, 6), 10000));

  const optimalPoints: Point2D[] =
    pathPoints.length > 0
      ? [{ x: pathPoints[pathPoints.length - 1].x, y: pathPoints[pathPoints.length - 1].y }]
      : [];

  return {
    isFeasible,
    isBounded: !isUnbounded,
    feasiblePolygon: vertices,
    constraintsLines,
    pathPoints,
    optimalPoints,
    objectiveCoeffs: [c1, c2],
    objectiveType: input.objective,
    maxBound,
  };
}

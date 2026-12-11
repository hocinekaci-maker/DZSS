import { Fraction } from './fraction';

/**
 * Opérations d'algèbre linéaire exactes sur des matrices de Fraction.
 */

export function identityMatrix(size: number): Fraction[][] {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? Fraction.ONE : Fraction.ZERO))
  );
}

/**
 * Inverse une matrice carrée m x m par élimination de Gauss-Jordan exacte.
 * Retourne null si la matrice est singulière.
 */
export function invertMatrix(matrix: Fraction[][]): Fraction[][] | null {
  const n = matrix.length;
  if (n === 0) return [];
  const aug: Fraction[][] = matrix.map((row, i) => [
    ...row.map((v) => v),
    ...Array.from({ length: n }, (_, j) => (i === j ? Fraction.ONE : Fraction.ZERO)),
  ]);

  for (let col = 0; col < n; col++) {
    // Recherche d'un pivot non nul
    let pivotRow = -1;
    for (let r = col; r < n; r++) {
      if (!aug[r][col].isZero()) {
        pivotRow = r;
        break;
      }
    }
    if (pivotRow === -1) return null;

    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }

    const pivotVal = aug[col][col];
    for (let c = 0; c < 2 * n; c++) {
      aug[col][c] = aug[col][c].div(pivotVal);
    }

    for (let r = 0; r < n; r++) {
      if (r === col || aug[r][col].isZero()) continue;
      const factor = aug[r][col];
      for (let c = 0; c < 2 * n; c++) {
        aug[r][c] = aug[r][c].sub(factor.mul(aug[col][c]));
      }
    }
  }

  return aug.map((row) => row.slice(n));
}

export function matMul(A: Fraction[][], B: Fraction[][]): Fraction[][] {
  const rows = A.length;
  const cols = B[0]?.length ?? 0;
  const inner = B.length;
  const res: Fraction[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Fraction.ZERO)
  );
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < inner; k++) {
      if (A[i][k].isZero()) continue;
      for (let j = 0; j < cols; j++) {
        res[i][j] = res[i][j].add(A[i][k].mul(B[k][j]));
      }
    }
  }
  return res;
}

export function matVecMul(A: Fraction[][], v: Fraction[]): Fraction[] {
  return A.map((row) =>
    row.reduce((acc, val, j) => acc.add(val.mul(v[j])), Fraction.ZERO)
  );
}

export function rowVecMatMul(v: Fraction[], A: Fraction[][]): Fraction[] {
  const cols = A[0]?.length ?? 0;
  const res: Fraction[] = Array.from({ length: cols }, () => Fraction.ZERO);
  for (let i = 0; i < v.length; i++) {
    if (v[i].isZero()) continue;
    for (let j = 0; j < cols; j++) {
      res[j] = res[j].add(v[i].mul(A[i][j]));
    }
  }
  return res;
}

export function vecDot(a: Fraction[], b: Fraction[]): Fraction {
  let acc = Fraction.ZERO;
  for (let i = 0; i < a.length; i++) {
    acc = acc.add(a[i].mul(b[i]));
  }
  return acc;
}

export function extractSubMatrix(A: Fraction[][], colIndices: number[]): Fraction[][] {
  return A.map((row) => colIndices.map((idx) => row[idx]));
}

export function extractColumn(A: Fraction[][], colIndex: number): Fraction[] {
  return A.map((row) => row[colIndex]);
}

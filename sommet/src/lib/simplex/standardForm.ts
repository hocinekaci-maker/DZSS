import { Fraction } from './fraction';
import { ConstraintOp, ProblemInput, StandardFormData } from './types';

function formatCoeffTerm(coeff: Fraction, varName: string, isFirst: boolean): string {
  if (coeff.isZero()) return '';
  const abs = coeff.abs();
  const sign = coeff.isNeg() ? ' - ' : isFirst ? '' : ' + ';
  const coeffStr = abs.eq(Fraction.ONE) ? '' : abs.toString();
  return `${sign}${coeffStr}${varName}`;
}

function formatCoeffLatex(coeff: Fraction, varName: string, isFirst: boolean): string {
  if (coeff.isZero()) return '';
  const abs = coeff.abs();
  const sign = coeff.isNeg() ? ' - ' : isFirst ? '' : ' + ';
  const coeffStr = abs.eq(Fraction.ONE) ? '' : abs.toLatex();
  const latexVar = varName.replace(/(\d+)$/, '_{$1}');
  return `${sign}${coeffStr}${latexVar}`;
}

/**
 * Convertit un problème P0 en forme standard P1 selon la Proposition 2.3.1 du cours :
 * - Maximisation transformée en minimisation (-z)
 * - Contraintes <= : variable de manque (+s)
 * - Contraintes >= : variable d'excès (-e)
 * - Variables d'écart numérotées à la suite des variables de décision (x_{n+1}, ...)
 */
export function toStandardForm(input: ProblemInput): StandardFormData {
  const n = input.objectiveCoeffs.length;
  const m = input.constraints.length;

  const decisionNames =
    input.variableNames && input.variableNames.length === n
      ? [...input.variableNames]
      : Array.from({ length: n }, (_, i) => `x${i + 1}`);

  const isMaxConverted = input.objective === 'max';
  const rawObj = input.objectiveCoeffs.map((v) => Fraction.from(v));
  const minDecisionCoeffs = isMaxConverted ? rawObj.map((c) => c.neg()) : rawObj;

  // Normalisation des contraintes pour garantir b >= 0
  const normConstraints = input.constraints.map((c) => {
    const rhs = Fraction.from(c.rhs);
    const coeffs = c.coeffs.map((v) => Fraction.from(v));
    if (rhs.isNeg()) {
      const flippedOp: ConstraintOp =
        c.op === '<=' ? '>=' : c.op === '>=' ? '<=' : '=';
      return {
        coeffs: coeffs.map((v) => v.neg()),
        op: flippedOp,
        rhs: rhs.neg(),
      };
    }
    return { coeffs, op: c.op, rhs };
  });

  const varNames = [...decisionNames];
  const slackVars: string[] = [];
  const excessVars: string[] = [];
  const artificialVars: string[] = [];

  // Indexation continue x_{n+1}, x_{n+2}, ... pour les variables d'écart
  let nextVarIndex = n + 1;

  // D'abord on ajoute les variables de manque / excès
  const rowSlackCol: (number | null)[] = Array(m).fill(null);
  const rowExcessCol: (number | null)[] = Array(m).fill(null);

  for (let i = 0; i < m; i++) {
    const op = normConstraints[i].op;
    if (op === '<=') {
      const name = `x${nextVarIndex++}`;
      rowSlackCol[i] = varNames.length;
      varNames.push(name);
      slackVars.push(name);
    } else if (op === '>=') {
      const name = `x${nextVarIndex++}`;
      rowExcessCol[i] = varNames.length;
      varNames.push(name);
      excessVars.push(name);
    }
  }

  // Ensuite, variables artificielles si contrainte >= ou =
  const rowArtificialCol: (number | null)[] = Array(m).fill(null);
  let artCount = 1;
  for (let i = 0; i < m; i++) {
    const op = normConstraints[i].op;
    if (op === '>=' || op === '=') {
      const name = `a${artCount++}`;
      rowArtificialCol[i] = varNames.length;
      varNames.push(name);
      artificialVars.push(name);
    }
  }

  const totalCols = varNames.length;
  const usesArtificialVars = artificialVars.length > 0;
  const methodUsed: StandardFormData['methodUsed'] = !usesArtificialVars
    ? 'trivial'
    : input.initMethod === 'big-m'
      ? 'big-m'
      : 'two-phase';

  const bigMValue = methodUsed === 'big-m' ? new Fraction(1000n, 1n) : undefined;

  const minObjectiveCoeffs: Fraction[] = Array.from({ length: totalCols }, (_, j) => {
    if (j < n) return minDecisionCoeffs[j];
    if (methodUsed === 'big-m' && j >= totalCols - artificialVars.length) {
      return bigMValue!;
    }
    return Fraction.ZERO;
  });

  const A: Fraction[][] = normConstraints.map((c, i) => {
    const row = Array.from({ length: totalCols }, () => Fraction.ZERO);
    for (let j = 0; j < n; j++) {
      row[j] = c.coeffs[j];
    }
    if (rowSlackCol[i] !== null) {
      row[rowSlackCol[i]!] = Fraction.ONE;
    }
    if (rowExcessCol[i] !== null) {
      row[rowExcessCol[i]!] = Fraction.MINUS_ONE;
    }
    if (rowArtificialCol[i] !== null) {
      row[rowArtificialCol[i]!] = Fraction.ONE;
    }
    return row;
  });

  const b = normConstraints.map((c) => c.rhs);

  // Génération texte & LaTeX de la forme standard
  const objTermsText: string[] = [];
  const objTermsLatex: string[] = [];
  for (let j = 0; j < n; j++) {
    const c = minDecisionCoeffs[j];
    if (!c.isZero()) {
      objTermsText.push(formatCoeffTerm(c, varNames[j], objTermsText.length === 0));
      objTermsLatex.push(formatCoeffLatex(c, varNames[j], objTermsLatex.length === 0));
    }
  }
  const objectiveText = `min z = ${objTermsText.join('') || '0'}`;
  const objectiveLatex = `\\min z = ${objTermsLatex.join('') || '0'}`;

  const equationsText: string[] = [];
  const equationsLatex: string[] = [];
  for (let i = 0; i < m; i++) {
    const termsT: string[] = [];
    const termsL: string[] = [];
    for (let j = 0; j < totalCols; j++) {
      const val = A[i][j];
      if (!val.isZero()) {
        termsT.push(formatCoeffTerm(val, varNames[j], termsT.length === 0));
        termsL.push(formatCoeffLatex(val, varNames[j], termsL.length === 0));
      }
    }
    equationsText.push(`${termsT.join('') || '0'} = ${b[i].toString()}`);
    equationsLatex.push(`${termsL.join('') || '0'} = ${b[i].toLatex()}`);
  }

  return {
    originalObjective: input.objective,
    isMaxConverted,
    decisionVarCount: n,
    varNames,
    slackVars,
    excessVars,
    artificialVars,
    minObjectiveCoeffs,
    A,
    b,
    usesArtificialVars,
    methodUsed,
    bigMValue,
    equationsText,
    equationsLatex,
    objectiveText,
    objectiveLatex,
  };
}

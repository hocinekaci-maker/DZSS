import { Fraction } from './fraction';
import { buildGraphical2D } from './graphical';
import {
  extractColumn,
  extractSubMatrix,
  invertMatrix,
  matMul,
  matVecMul,
  rowVecMatMul,
  vecDot,
} from './matrix';
import { toStandardForm } from './standardForm';
import {
  ConstraintOp,
  DualProblemData,
  ObjectiveType,
  ProblemInput,
  SimplexIterationSnapshot,
  SimplexResult,
  StandardFormData,
} from './types';

const MAX_ITERATIONS = 100;

interface PhaseRunResult {
  iterations: SimplexIterationSnapshot[];
  finalStatus: 'optimal' | 'unbounded' | 'infeasible';
  finalBasic: number[];
  finalBInv: Fraction[][];
  finalBBar: Fraction[];
  finalZMin: Fraction;
  isDegenerate: boolean;
}

function buildExplanations(
  phase: 1 | 2,
  isOutOfCourse: boolean,
  std: StandardFormData,
  basicNames: string[],
  nonBasicNames: string[],
  bBar: Fraction[],
  reducedCosts: Fraction[],
  enteringName: string | null,
  enteringCost: Fraction | null,
  P: Fraction[] | null,
  ratios: (Fraction | null)[] | null,
  leavingName: string | null,
  leavingRatio: Fraction | null,
  status: SimplexIterationSnapshot['status']
) {
  const phaseLabel = isOutOfCourse
    ? phase === 1
      ? 'Phase I (ajout hors cours)'
      : 'Phase II'
    : 'Algorithme du simplexe';

  let whyEnter = '';
  let whyLeave = '';
  let explanationQuick = '';
  let explanationDetailed = '';

  if (status === 'optimal') {
    whyEnter =
      'Tous les coûts réduits c̄ⱼ ≥ 0 : aucune variable hors-base ne peut réduire davantage la fonction objectif z.';
    whyLeave = 'Aucune sortie nécessaire : la base courante est optimale.';
    explanationQuick = `${phaseLabel} : tous les coûts réduits sont ≥ 0. La solution de base courante est optimale.`;
    explanationDetailed =
      `Test d'optimalité : c̄ₑᵀ = [${reducedCosts.map((c) => c.toString()).join(', ')}] ≥ 0. ` +
      `Conformément au cours (section 2.3.5), toute augmentation d'une variable hors-base augmenterait ou maintiendrait z. ` +
      `Base optimale VB = {${basicNames.join(', ')}} avec b̄ = [${bBar.map((v) => v.toString()).join(', ')}]ᵀ.`;
  } else if (status === 'unbounded') {
    whyEnter = `${enteringName} entre car c̄ = ${enteringCost?.toString()} < 0 (coût réduit le plus négatif).`;
    whyLeave = `Tous les Pᵢ ≤ 0 dans la colonne P = B⁻¹Aₗ : aucune variable de base ne s'annule quand ${enteringName} augmente vers +∞.`;
    explanationQuick = `Solution non bornée : ${enteringName} peut croître indéfiniment sans violer aucune contrainte.`;
    explanationDetailed =
      `Pour la variable entrante ${enteringName} (c̄ = ${enteringCost?.toString()}), ` +
      `le vecteur direction vaut P = [${P?.map((v) => v.toString()).join(', ')}]ᵀ ≤ 0. ` +
      `D'après le cours (section 2.3.6, cas 1), ∀i, Pᵢ ≤ 0 implique x_b ≥ 0 pour tout ${enteringName} ≥ 0 : z → -∞.`;
  } else {
    whyEnter = `${enteringName} a le coût réduit le plus négatif (${enteringCost?.toString()} < 0) : c'est la variable qui réduit le plus vite z.`;
    whyLeave = `${leavingName} possède le plus petit ratio positif b̄ᵢ / Pᵢ = ${leavingRatio?.toString()} (les lignes avec Pᵢ ≤ 0 sont non critiques).`;
    explanationQuick = `On fait entrer ${enteringName} (c̄ = ${enteringCost?.toString()}) et sortir ${leavingName} (ratio min = ${leavingRatio?.toString()}).`;
    const ratioDesc =
      ratios
        ?.map((r, i) => `${basicNames[i]}: ${r === null ? '∞ (non critique)' : r.toString()}`)
        .join(', ') ?? '';
    explanationDetailed =
      `${phaseLabel} — 1) Coûts réduits c̄ₑᵀ = cₑᵀ - c_bᵀ B⁻¹E sur {${nonBasicNames.join(', ')}} : ` +
      `[${reducedCosts.map((c) => c.toString()).join(', ')}]. Le minimum négatif désigne ${enteringName}. ` +
      `2) Direction P = B⁻¹Aₗ = [${P?.map((v) => v.toString()).join(', ')}]ᵀ. ` +
      `3) Ratios b̄/P : {${ratioDesc}}. Le minimum positif est atteint en ${leavingName} (${leavingRatio?.toString()}).`;
  }

  return { whyEnter, whyLeave, explanationQuick, explanationDetailed };
}

function runSimplexPhase(
  std: StandardFormData,
  A: Fraction[][],
  b: Fraction[],
  costVec: Fraction[],
  activeColIndices: number[],
  initialBasic: number[],
  phase: 1 | 2,
  isOutOfCourse: boolean,
  startIterationIndex: number
): PhaseRunResult {
  let basic = [...initialBasic];
  const iterations: SimplexIterationSnapshot[] = [];
  const visitedBases = new Set<string>();
  let isDegenerate = false;

  for (let step = 0; step < MAX_ITERATIONS; step++) {
    const iterIndex = startIterationIndex + step;
    const nonBasic = activeColIndices.filter((c) => !basic.includes(c));
    const basicNames = basic.map((i) => std.varNames[i]);
    const nonBasicNames = nonBasic.map((i) => std.varNames[i]);

    const B = extractSubMatrix(A, basic);
    const BInv = invertMatrix(B);
    if (!BInv) {
      throw new Error(`Base singulière rencontrée à l'itération ${iterIndex}`);
    }
    const E = extractSubMatrix(A, nonBasic);
    const bBar = matVecMul(BInv, b);

    if (bBar.some((v) => v.isZero())) {
      isDegenerate = true;
    }

    const cb = basic.map((i) => costVec[i]);
    const ce = nonBasic.map((i) => costVec[i]);
    // c_b^T * B^-1
    const yT = rowVecMatMul(cb, BInv);
    // c_b^T * B^-1 * E
    const yTE = rowVecMatMul(yT, E);
    // c̄_e^T = c_e^T - c_b^T * B^-1 * E
    const reducedCosts = ce.map((val, idx) => val.sub(yTE[idx]));

    // Coûts réduits complets sur activeColIndices
    const A_active = extractSubMatrix(A, activeColIndices);
    const yTA = rowVecMatMul(yT, A_active);
    const fullReducedCosts = activeColIndices.map((col, idx) => costVec[col].sub(yTA[idx]));
    const tableauRows = matMul(BInv, A_active);

    const zMin = vecDot(cb, bBar);
    const zDisplay =
      phase === 2 && std.isMaxConverted ? zMin.neg() : zMin;

    // Règle d'entrée (cours : le plus négatif). Si base déjà visitée (cyclage), règle de Bland.
    const baseKey = [...basic].sort((a, b2) => a - b2).join(',');
    const useBland = visitedBases.has(baseKey);
    visitedBases.add(baseKey);

    let enteringPosInNonBasic = -1;
    if (useBland) {
      for (let j = 0; j < reducedCosts.length; j++) {
        if (reducedCosts[j].isNeg()) {
          enteringPosInNonBasic = j;
          break;
        }
      }
    } else {
      let bestCost = Fraction.ZERO;
      for (let j = 0; j < reducedCosts.length; j++) {
        if (reducedCosts[j].lt(bestCost)) {
          bestCost = reducedCosts[j];
          enteringPosInNonBasic = j;
        }
      }
    }

    if (enteringPosInNonBasic === -1) {
      const exp = buildExplanations(
        phase,
        isOutOfCourse,
        std,
        basicNames,
        nonBasicNames,
        bBar,
        reducedCosts,
        null,
        null,
        null,
        null,
        null,
        null,
        'optimal'
      );
      iterations.push({
        index: iterIndex,
        phase,
        isOutOfCourseMethod: isOutOfCourse,
        basicIndices: [...basic],
        nonBasicIndices: [...nonBasic],
        basicNames,
        nonBasicNames,
        B,
        BInv,
        E,
        bBar,
        reducedCosts,
        fullReducedCosts,
        tableauRows,
        zMin,
        zDisplay,
        enteringIndex: null,
        enteringName: null,
        P: null,
        ratios: null,
        leavingPos: null,
        leavingIndex: null,
        leavingName: null,
        pivotValue: null,
        status: 'optimal',
        isDegenerate: bBar.some((v) => v.isZero()),
        ...exp,
      });
      return {
        iterations,
        finalStatus: 'optimal',
        finalBasic: basic,
        finalBInv: BInv,
        finalBBar: bBar,
        finalZMin: zMin,
        isDegenerate,
      };
    }

    const enteringIndex = nonBasic[enteringPosInNonBasic];
    const enteringName = std.varNames[enteringIndex];
    const enteringCost = reducedCosts[enteringPosInNonBasic];
    const Al = extractColumn(A, enteringIndex);
    const P = matVecMul(BInv, Al);

    // Ratios bBar_i / P_i pour P_i > 0
    const ratios: (Fraction | null)[] = P.map((pi, i) =>
      pi.isPos() ? bBar[i].div(pi) : null
    );

    let leavingPos = -1;
    let minRatio: Fraction | null = null;
    for (let i = 0; i < ratios.length; i++) {
      const r = ratios[i];
      if (r === null) continue;
      if (minRatio === null || r.lt(minRatio)) {
        minRatio = r;
        leavingPos = i;
      }
    }

    if (leavingPos === -1) {
      const exp = buildExplanations(
        phase,
        isOutOfCourse,
        std,
        basicNames,
        nonBasicNames,
        bBar,
        reducedCosts,
        enteringName,
        enteringCost,
        P,
        ratios,
        null,
        null,
        'unbounded'
      );
      iterations.push({
        index: iterIndex,
        phase,
        isOutOfCourseMethod: isOutOfCourse,
        basicIndices: [...basic],
        nonBasicIndices: [...nonBasic],
        basicNames,
        nonBasicNames,
        B,
        BInv,
        E,
        bBar,
        reducedCosts,
        fullReducedCosts,
        tableauRows,
        zMin,
        zDisplay,
        enteringIndex,
        enteringName,
        P,
        ratios,
        leavingPos: null,
        leavingIndex: null,
        leavingName: null,
        pivotValue: null,
        status: 'unbounded',
        isDegenerate: bBar.some((v) => v.isZero()),
        ...exp,
      });
      return {
        iterations,
        finalStatus: 'unbounded',
        finalBasic: basic,
        finalBInv: BInv,
        finalBBar: bBar,
        finalZMin: zMin,
        isDegenerate,
      };
    }

    const leavingIndex = basic[leavingPos];
    const leavingName = std.varNames[leavingIndex];
    const pivotValue = P[leavingPos];

    const exp = buildExplanations(
      phase,
      isOutOfCourse,
      std,
      basicNames,
      nonBasicNames,
      bBar,
      reducedCosts,
      enteringName,
      enteringCost,
      P,
      ratios,
      leavingName,
      minRatio,
      'iterate'
    );

    iterations.push({
      index: iterIndex,
      phase,
      isOutOfCourseMethod: isOutOfCourse,
      basicIndices: [...basic],
      nonBasicIndices: [...nonBasic],
      basicNames,
      nonBasicNames,
      B,
      BInv,
      E,
      bBar,
      reducedCosts,
      fullReducedCosts,
      tableauRows,
      zMin,
      zDisplay,
      enteringIndex,
      enteringName,
      P,
      ratios,
      leavingPos,
      leavingIndex,
      leavingName,
      pivotValue,
      status: 'iterate',
      isDegenerate: bBar.some((v) => v.isZero()),
      ...exp,
    });

    // Mise à jour de la base : on garde l'ordre initial en remplaçant à leavingPos (p. 40)
    basic[leavingPos] = enteringIndex;
  }

  throw new Error('Nombre maximal d’itérations dépassé (cyclage potentiel).');
}

function buildDualProblem(
  input: ProblemInput,
  std: StandardFormData,
  finalBasic: number[] | null,
  finalBInv: Fraction[][] | null,
  finalZ: Fraction
): DualProblemData {
  const m = input.constraints.length;
  const n = input.objectiveCoeffs.length;
  const dualVarNames = Array.from({ length: m }, (_, i) => `y${i + 1}`);
  const dualObj: ObjectiveType = input.objective === 'max' ? 'min' : 'max';
  const objectiveCoeffs = input.constraints.map((c) => Fraction.from(c.rhs));

  const constraints = Array.from({ length: n }, (_, j) => {
    const coeffs = input.constraints.map((c) => Fraction.from(c.coeffs[j]));
    const op: ConstraintOp = input.objective === 'max' ? '>=' : '<=';
    const rhs = Fraction.from(input.objectiveCoeffs[j]);
    return { coeffs, op, rhs };
  });

  let dualSolution: Fraction[] | null = null;
  if (finalBasic && finalBInv) {
    // y^T = c_b^T B^-1 (en convention du problème original)
    const cbOrig = finalBasic.map((idx) =>
      std.isMaxConverted ? std.minObjectiveCoeffs[idx].neg() : std.minObjectiveCoeffs[idx]
    );
    dualSolution = rowVecMatMul(cbOrig, finalBInv).map((v) => v.abs());
  }

  return {
    objective: dualObj,
    dualVarNames,
    objectiveCoeffs,
    constraints,
    dualSolution,
    dualOptimalZ: finalBasic ? finalZ : null,
    isOutOfCourse: true,
  };
}

/**
 * Résout un programme linéaire complet en fractions exactes selon les conventions du PDF.
 */
export function solveSimplex(input: ProblemInput): SimplexResult {
  const std = toStandardForm(input);
  const m = std.b.length;
  const totalCols = std.varNames.length;
  const artStartIdx = totalCols - std.artificialVars.length;

  // Détermination de la base initiale (1 colonne identité par ligne)
  const initialBasic: number[] = [];
  for (let i = 0; i < m; i++) {
    let found = -1;
    // Cherche d'abord une variable d'écart ou artificielle avec +1 en ligne i et 0 ailleurs
    for (let j = std.decisionVarCount; j < totalCols; j++) {
      const isUnit = std.A.every((row, r) =>
        r === i ? row[j].eq(Fraction.ONE) : row[j].isZero()
      );
      if (isUnit) {
        found = j;
        break;
      }
    }
    if (found === -1) {
      throw new Error(`Impossible de construire la base initiale à la ligne ${i + 1}`);
    }
    initialBasic.push(found);
  }

  let allIterations: SimplexIterationSnapshot[] = [];
  let isDegenerate = false;
  let finalRun: PhaseRunResult;

  if (std.methodUsed === 'trivial') {
    const activeCols = Array.from({ length: totalCols }, (_, i) => i);
    finalRun = runSimplexPhase(
      std,
      std.A,
      std.b,
      std.minObjectiveCoeffs,
      activeCols,
      initialBasic,
      2,
      false,
      1
    );
    allIterations = finalRun.iterations;
    isDegenerate = finalRun.isDegenerate;
  } else if (std.methodUsed === 'big-m') {
    const activeCols = Array.from({ length: totalCols }, (_, i) => i);
    finalRun = runSimplexPhase(
      std,
      std.A,
      std.b,
      std.minObjectiveCoeffs,
      activeCols,
      initialBasic,
      2,
      true,
      1
    );
    allIterations = finalRun.iterations;
    isDegenerate = finalRun.isDegenerate;

    // Vérifier si une variable artificielle reste > 0 à l'optimum
    if (finalRun.finalStatus === 'optimal') {
      const hasPositiveArt = finalRun.finalBasic.some(
        (colIdx, pos) => colIdx >= artStartIdx && finalRun.finalBBar[pos].isPos()
      );
      if (hasPositiveArt) {
        finalRun.finalStatus = 'infeasible';
      }
    }
  } else {
    // Méthode en deux phases (ajout hors cours)
    const activeColsP1 = Array.from({ length: totalCols }, (_, i) => i);
    const phase1Cost = Array.from({ length: totalCols }, (_, j) =>
      j >= artStartIdx ? Fraction.ONE : Fraction.ZERO
    );
    const p1 = runSimplexPhase(
      std,
      std.A,
      std.b,
      phase1Cost,
      activeColsP1,
      initialBasic,
      1,
      true,
      1
    );
    allIterations.push(...p1.iterations);
    isDegenerate = p1.isDegenerate;

    if (p1.finalStatus !== 'optimal' || p1.finalZMin.isPos()) {
      // Problème infaisable
      const dual = buildDualProblem(input, std, null, null, Fraction.ZERO);
      return {
        status: 'infeasible',
        isDegenerate,
        standardForm: std,
        iterations: allIterations,
        optimalValues: {},
        optimalZMin: Fraction.ZERO,
        optimalZ: Fraction.ZERO,
        graphical2D: buildGraphical2D(input, allIterations, false),
        dual,
        interpretation: [
          'Le problème est infaisable : aucune solution ne satisfait simultanément toutes les contraintes.',
          `En Phase I, la somme minimale des variables artificielles vaut ${p1.finalZMin.toString()} > 0.`,
        ],
      };
    }

    // Retrait des variables artificielles hors-base (et gestion cas dégénéré si artificielle à 0 en base)
    const activeColsP2 = Array.from({ length: artStartIdx }, (_, i) => i);
    let p2Basic = [...p1.finalBasic];
    // Si une variable artificielle est en base avec valeur 0, on la pivote avec une colonne non-artificielle si possible
    for (let pos = 0; pos < p2Basic.length; pos++) {
      if (p2Basic[pos] >= artStartIdx) {
        const replacement = activeColsP2.find((col) => {
          if (p2Basic.includes(col)) return false;
          const candidate = [...p2Basic];
          candidate[pos] = col;
          return invertMatrix(extractSubMatrix(std.A, candidate)) !== null;
        });
        if (replacement !== undefined) {
          p2Basic[pos] = replacement;
        } else {
          activeColsP2.push(p2Basic[pos]);
        }
      }
    }

    finalRun = runSimplexPhase(
      std,
      std.A,
      std.b,
      std.minObjectiveCoeffs,
      activeColsP2,
      p2Basic,
      2,
      false,
      allIterations.length + 1
    );
    allIterations.push(...finalRun.iterations);
    isDegenerate = isDegenerate || finalRun.isDegenerate;
  }

  // Cas infaisable (Big M)
  if (finalRun.finalStatus === 'infeasible') {
    const dual = buildDualProblem(input, std, null, null, Fraction.ZERO);
    return {
      status: 'infeasible',
      isDegenerate,
      standardForm: std,
      iterations: allIterations,
      optimalValues: {},
      optimalZMin: Fraction.ZERO,
      optimalZ: Fraction.ZERO,
      graphical2D: buildGraphical2D(input, allIterations, false),
      dual,
      interpretation: [
        'Le problème est infaisable : au moins une variable artificielle reste strictement positive à l’optimum.',
      ],
    };
  }

  // Cas non borné
  if (finalRun.finalStatus === 'unbounded') {
    const dual = buildDualProblem(input, std, null, null, Fraction.ZERO);
    return {
      status: 'unbounded',
      isDegenerate,
      standardForm: std,
      iterations: allIterations,
      optimalValues: {},
      optimalZMin: Fraction.ZERO,
      optimalZ: Fraction.ZERO,
      graphical2D: buildGraphical2D(input, allIterations, true),
      dual,
      interpretation: [
        'La solution est non bornée : tous les coefficients Pᵢ de la variable entrante sont ≤ 0.',
        'La fonction objectif peut être améliorée indéfiniment sans quitter la région réalisable.',
      ],
    };
  }

  // Solution optimale atteinte
  const optimalValues: Record<string, Fraction> = {};
  for (let j = 0; j < totalCols; j++) {
    optimalValues[std.varNames[j]] = Fraction.ZERO;
  }
  finalRun.finalBasic.forEach((colIdx, pos) => {
    optimalValues[std.varNames[colIdx]] = finalRun.finalBBar[pos];
  });

  const optimalZMin = finalRun.finalZMin;
  const optimalZ = std.isMaxConverted ? optimalZMin.neg() : optimalZMin;

  // Détection de solutions multiples : c̄_j = 0 pour une VHB à l'optimum (section 3.1.2)
  const lastIter = allIterations[allIterations.length - 1];
  let status: SimplexResult['status'] = 'optimal';
  let alternativeOptima: SimplexResult['alternativeOptima'] = undefined;

  const zeroCostIdx = lastIter.reducedCosts.findIndex((c) => c.isZero());
  if (zeroCostIdx !== -1) {
    const altCol = lastIter.nonBasicIndices[zeroCostIdx];
    const altName = std.varNames[altCol];
    const P_alt = matVecMul(finalRun.finalBInv, extractColumn(std.A, altCol));
    const ratiosAlt = P_alt.map((pi, i) => (pi.isPos() ? finalRun.finalBBar[i].div(pi) : null));
    let leavePos = -1;
    let minR: Fraction | null = null;
    for (let i = 0; i < ratiosAlt.length; i++) {
      const r = ratiosAlt[i];
      if (r !== null && (minR === null || r.lt(minR))) {
        minR = r;
        leavePos = i;
      }
    }
    if (leavePos !== -1) {
      status = 'multiple';
      const altBasic = [...finalRun.finalBasic];
      altBasic[leavePos] = altCol;
      const B2 = extractSubMatrix(std.A, altBasic);
      const B2Inv = invertMatrix(B2);
      if (B2Inv) {
        const b2Bar = matVecMul(B2Inv, std.b);
        const vertex2: Record<string, Fraction> = {};
        for (let j = 0; j < totalCols; j++) vertex2[std.varNames[j]] = Fraction.ZERO;
        altBasic.forEach((col, pos) => {
          vertex2[std.varNames[col]] = b2Bar[pos];
        });
        alternativeOptima = {
          vertex1: optimalValues,
          vertex2,
          enteringName: altName,
          description: `Le coût réduit de ${altName} est nul (c̄ = 0) à l'optimum. On peut faire entrer ${altName} à coût constant pour obtenir un second sommet optimal, et toute combinaison convexe c·e₁ + (1−c)·e₂ (0 ≤ c ≤ 1) est également optimale.`,
        };
      }
    }
  }

  const interpretation: string[] = [];
  for (let j = 0; j < std.decisionVarCount; j++) {
    const vName = std.varNames[j];
    interpretation.push(`${vName} = ${optimalValues[vName].toString()}`);
  }
  for (const sName of std.slackVars) {
    const val = optimalValues[sName];
    interpretation.push(
      val.isZero()
        ? `${sName} = 0 (ressource saturée / contrainte critique)`
        : `${sName} = ${val.toString()} (ressource restante non consommée)`
    );
  }
  if (status === 'multiple') {
    interpretation.push(
      `Solutions multiples détectées : un coût réduit hors-base est nul à l'optimum.`
    );
  }
  if (isDegenerate) {
    interpretation.push(
      `Solution dégénérée détectée : au moins une variable de base vaut 0.`
    );
  }

  const dual = buildDualProblem(input, std, finalRun.finalBasic, finalRun.finalBInv, optimalZ);

  return {
    status,
    isDegenerate,
    standardForm: std,
    iterations: allIterations,
    optimalValues,
    optimalZMin,
    optimalZ,
    alternativeOptima,
    graphical2D: buildGraphical2D(input, allIterations, false),
    dual,
    interpretation,
  };
}

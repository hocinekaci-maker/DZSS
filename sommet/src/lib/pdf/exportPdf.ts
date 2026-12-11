import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ProblemInput, SimplexResult } from '@/lib/simplex/types';

function addHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(21, 26, 45); // #151A2D
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('SOMMET — Résolution Simplexe', 14, 12);
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(`${title}  |  ${subtitle}`, 14, 20);
  doc.setTextColor(21, 26, 45);
}

function ensureSpace(doc: jsPDF, y: number, needed = 30): number {
  if (y + needed > 280) {
    doc.addPage();
    return 22;
  }
  return y;
}

function addExplanationBox(
  doc: jsPDF,
  y: number,
  title: string,
  lines: string[]
): number {
  const cleanLines = lines.filter(Boolean);
  const wrapped: string[] = [];
  doc.setFontSize(9);
  for (const line of cleanLines) {
    const split = doc.splitTextToSize(line, 174) as string[];
    wrapped.push(...split);
  }
  const boxHeight = 10 + wrapped.length * 4.5;
  y = ensureSpace(doc, y, boxHeight + 6);

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, y, 182, boxHeight, 2, 2, 'FD');

  doc.setFontSize(9.5);
  doc.setTextColor(47, 75, 224);
  doc.text(title, 18, y + 6);

  doc.setFontSize(8.8);
  doc.setTextColor(21, 26, 45);
  let textY = y + 11.5;
  for (const wLine of wrapped) {
    doc.text(wLine, 18, textY);
    textY += 4.5;
  }
  return y + boxHeight + 6;
}

function formatLinearExpr(
  coeffs: (number | string)[],
  varNames: string[],
  limit = 14
): string {
  const terms: string[] = [];
  for (let i = 0; i < Math.min(coeffs.length, limit); i++) {
    terms.push(`${coeffs[i]}·${varNames[i] || `x${i + 1}`}`);
  }
  if (coeffs.length > limit) {
    terms.push(`... (+${coeffs.length - limit} variables)`);
  }
  return terms.join(' + ');
}

function renderIterationBlock(
  doc: jsPDF,
  y: number,
  it: SimplexResult['iterations'][number],
  result: SimplexResult,
  displayMode: 'fraction' | 'decimal'
): number {
  y = ensureSpace(doc, y, 50);
  doc.setFontSize(11);
  doc.setTextColor(21, 26, 45);
  doc.text(
    `Itération ${it.index} (${it.phase === 1 ? 'Phase I — ajout hors cours' : 'Phase II'}) — Base VB = {${it.basicNames.join(', ')}} | z = ${it.zDisplay.toDisplay(displayMode)}`,
    14,
    y
  );
  y += 6;

  // Explication complète de l'itération
  y = addExplanationBox(doc, y, 'Explication de l’itération', [
    `• Pourquoi on fait ça : ${it.explanationDetailed}`,
    `• Critère d’entrée : ${it.whyEnter}`,
    `• Critère de sortie : ${it.whyLeave}`,
  ]);

  const totalCols = it.basicNames.length + it.nonBasicNames.length;
  if (totalCols <= 14) {
    const head = ['VB', ...it.basicNames, ...it.nonBasicNames, 'b̄', 'Ratio'];
    const body = it.basicNames.map((bName, r) => [
      bName,
      ...it.tableauRows[r].map((v) => v.toDisplay(displayMode)),
      it.bBar[r].toDisplay(displayMode),
      it.ratios && it.ratios[r] ? it.ratios[r]!.toDisplay(displayMode) : '∞',
    ]);
    body.push([
      'c̄ⱼ',
      ...it.fullReducedCosts.map((v) => v.toDisplay(displayMode)),
      `z=${it.zDisplay.toDisplay(displayMode)}`,
      '',
    ]);
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [47, 75, 224] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  } else {
    // Format compact lisible pour les grands problèmes (ex. 100 variables)
    const body = it.basicNames.map((bName, r) => [
      bName,
      it.bBar[r].toDisplay(displayMode),
      it.P ? it.P[r].toDisplay(displayMode) : '—',
      it.ratios && it.ratios[r] ? it.ratios[r]!.toDisplay(displayMode) : '∞',
    ]);
    autoTable(doc, {
      startY: y,
      head: [['Variable de base (VB)', 'Valeur b̄', it.enteringName ? `Colonne P (${it.enteringName})` : 'P', 'Ratio b̄/P']],
      body,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [47, 75, 224] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

    const negCosts = it.nonBasicNames
      .map((name, idx) => ({ name, val: it.reducedCosts[idx] }))
      .filter((c) => c.val.isNeg())
      .slice(0, 12)
      .map((c) => `${c.name}: ${c.val.toDisplay(displayMode)}`)
      .join(', ');
    doc.setFontSize(8.5);
    doc.text(
      `Coûts réduits négatifs (${it.nonBasicNames.length} VHB au total) : ${negCosts || 'Aucun (tous ≥ 0)'}`,
      14,
      y,
      { maxWidth: 182 }
    );
    y += 10;
  }

  return y;
}

/**
 * Exporte une étape spécifique en PDF avec toutes ses explications.
 */
export function exportStepPdf(
  stepNumber: number,
  stepTitle: string,
  input: ProblemInput,
  result: SimplexResult,
  displayMode: 'fraction' | 'decimal' = 'fraction'
) {
  const doc = new jsPDF();
  addHeader(doc, input.title || 'Programme Linéaire', stepTitle);

  let y = 34;

  if (stepNumber === 1) {
    y = addExplanationBox(doc, y, 'Pourquoi on fait ça ?', [
      'On formalise le problème sous forme initiale P₀ : variables de décision xᵢ ≥ 0, fonction objectif linéaire et contraintes linéaires.',
    ]);
    doc.setFontSize(10);
    doc.text(
      `Objectif : ${input.objective.toUpperCase()} Z = ${formatLinearExpr(input.objectiveCoeffs, result.standardForm.varNames)}`,
      14,
      y,
      { maxWidth: 182 }
    );
    y += 10;
    autoTable(doc, {
      startY: y,
      head: [['Contrainte', 'Expression', 'Sens', 'Second membre']],
      body: input.constraints.map((c, i) => [
        `C${i + 1}`,
        formatLinearExpr(c.coeffs, result.standardForm.varNames),
        c.op,
        String(c.rhs),
      ]),
      styles: { fontSize: 8 },
    });
  } else if (stepNumber === 2) {
    y = addExplanationBox(doc, y, 'Pourquoi on fait ça ?', [
      'Proposition 2.3.1 du cours : on ramène toute maximisation à min (−z), on ajoute +sᵢ pour les contraintes ≤ et −eᵢ pour les contraintes ≥.',
    ]);
    doc.setFontSize(9.5);
    doc.text(result.standardForm.objectiveText, 14, y, { maxWidth: 182 });
    y += 8;
    result.standardForm.equationsText.slice(0, 30).forEach((eq) => {
      y = ensureSpace(doc, y, 8);
      doc.text(eq, 14, y, { maxWidth: 182 });
      y += 6;
    });
  } else if (stepNumber === 3 || stepNumber === 4) {
    result.iterations.forEach((it) => {
      y = renderIterationBlock(doc, y, it, result, displayMode);
    });
  } else if (stepNumber === 5) {
    y = addExplanationBox(doc, y, 'Critère d’optimalité (Section 2.3.5)', [
      'Lorsque tous les coûts réduits c̄ⱼ ≥ 0, aucune variable hors-base ne peut améliorer z. Par convexité, le sommet courant est optimal global.',
    ]);
    doc.setFontSize(11);
    doc.text(`Statut : ${result.status.toUpperCase()}`, 14, y);
    y += 7;
    doc.text(
      `Z* = ${result.optimalZ.toDisplay(displayMode)} (convention min : z = ${result.optimalZMin.toDisplay(displayMode)})`,
      14,
      y
    );
    y += 9;
    const nonZeroEntries = Object.entries(result.optimalValues).filter(
      ([, v]) => !v.isZero()
    );
    autoTable(doc, {
      startY: y,
      head: [['Variable non nulle', 'Valeur optimale']],
      body: nonZeroEntries.map(([k, v]) => [k, v.toDisplay(displayMode)]),
      styles: { fontSize: 8.5 },
    });
  } else if (stepNumber === 7) {
    y = addExplanationBox(doc, y, 'Interprétation & Dualité (Section 3.3 — ajout hors cours)', [
      'Les variables d’écart nulles identifient les contraintes critiques (ressources saturées). Le problème Dual associe un prix marginal yᵢ à chaque contrainte.',
    ]);
    result.interpretation.forEach((line) => {
      y = ensureSpace(doc, y, 8);
      doc.setFontSize(9.5);
      doc.text(`• ${line}`, 14, y, { maxWidth: 182 });
      y += 6;
    });
  } else {
    doc.setFontSize(10);
    doc.text(stepTitle, 14, y);
    y += 8;
    doc.text('Consultez le rapport PDF complet pour l’ensemble des explications.', 14, y);
  }

  doc.save(`sommet-etape-${stepNumber}.pdf`);
}

/**
 * Exporte la résolution complète en PDF avec toutes les explications pédagogiques
 * étape par étape (page de garde, modèle P0, forme standard P1, base initiale,
 * itérations détaillées, graphique 2D, solution optimale, dual et conclusion).
 */
export function exportFullPdf(
  input: ProblemInput,
  result: SimplexResult,
  displayMode: 'fraction' | 'decimal' = 'fraction',
  svgElement?: SVGSVGElement | null
) {
  const doc = new jsPDF();

  // Page de garde
  doc.setFillColor(21, 26, 45);
  doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(47, 75, 224);
  doc.rect(0, 0, 14, 297, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.text('SOMMET', 28, 65);
  doc.setFontSize(13);
  doc.setTextColor(199, 210, 254);
  doc.text('Rapport complet et pédagogique de Programmation Linéaire', 28, 77);
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(input.title || 'Problème de Programmation Linéaire', 28, 115, { maxWidth: 160 });
  doc.setFontSize(10.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Méthode du Simplexe (Conventions Y. Hamam & H. Talbot, E.S.I.E.E.)', 28, 132);
  doc.text(
    `Dimensions : ${result.standardForm.decisionVarCount} variables de décision, ${input.constraints.length} contraintes`,
    28,
    144
  );
  doc.text(`Itérations effectuées : ${result.iterations.length}`, 28, 152);
  doc.text(`Date : ${new Date().toLocaleDateString('fr-FR')}`, 28, 250);
  doc.text(`Statut final : ${result.status.toUpperCase()}`, 28, 258);

  // Page 2 : Étapes 1, 2 et 3
  doc.addPage();
  addHeader(doc, input.title || 'Problème', 'Étapes 1 à 3 : Modèle, Forme standard & Base initiale');
  let y = 34;

  doc.setFontSize(12);
  doc.text('1. Énoncé et Modèle initial (P₀)', 14, y);
  y += 6;
  y = addExplanationBox(doc, y, 'Objectif de l’étape 1', [
    'Identifier les variables de décision positives xᵢ ≥ 0, la fonction objectif linéaire à optimiser et les contraintes.',
  ]);
  doc.setFontSize(9.5);
  doc.text(
    `${input.objective.toUpperCase()} Z = ${formatLinearExpr(input.objectiveCoeffs, result.standardForm.varNames)}`,
    14,
    y,
    { maxWidth: 182 }
  );
  y += 8;

  autoTable(doc, {
    startY: y,
    head: [['Contrainte', 'Expression', 'Sens', 'Second membre']],
    body: input.constraints.slice(0, 25).map((c, i) => [
      `C${i + 1}`,
      formatLinearExpr(c.coeffs, result.standardForm.varNames, 10),
      c.op,
      String(c.rhs),
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [21, 26, 45] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  y = ensureSpace(doc, y, 40);
  doc.setFontSize(12);
  doc.text('2. Passage à la forme standard (P₁)', 14, y);
  y += 6;
  y = addExplanationBox(doc, y, 'Règle du cours (Proposition 2.3.1)', [
    '• Toute maximisation est multipliée par −1 pour devenir une minimisation.',
    '• Contraintes ≤ : ajout d’une variable de manque (+). Contraintes ≥ : ajout d’une variable d’excès (−).',
  ]);
  doc.setFontSize(9);
  doc.text(result.standardForm.objectiveText.slice(0, 140), 14, y, { maxWidth: 182 });
  y += 6;
  result.standardForm.equationsText.slice(0, 20).forEach((eq) => {
    y = ensureSpace(doc, y, 6);
    doc.text(eq.slice(0, 140), 14, y, { maxWidth: 182 });
    y += 5;
  });
  y += 5;

  y = ensureSpace(doc, y, 30);
  doc.setFontSize(12);
  doc.text('3. Base initiale réalisable (VB₀)', 14, y);
  y += 6;
  y = addExplanationBox(doc, y, 'Initialisation du Simplexe', [
    result.standardForm.usesArtificialVars
      ? `Ajout hors cours (${result.standardForm.methodUsed === 'big-m' ? 'Grands M' : 'Deux Phases'}) : des variables artificielles ont été introduites car des contraintes ≥ ou = empêchaient une base triviale.`
      : 'La base triviale constituée des variables d’écart vérifie B = I et b̄ = B⁻¹b ≥ 0.',
    `VB₀ = {${result.iterations[0]?.basicNames.join(', ')}}`,
  ]);

  // Page 3+ : Étape 4 — Itérations détaillées
  doc.addPage();
  addHeader(doc, input.title || 'Problème', 'Étape 4 : Déroulement détaillé des itérations');
  y = 34;

  result.iterations.forEach((it) => {
    y = renderIterationBlock(doc, y, it, result, displayMode);
  });

  // Page finale : Optimum, Interprétation, Dual & Conclusion
  doc.addPage();
  addHeader(doc, input.title || 'Problème', 'Étapes 5 à 7 : Solution optimale, Interprétation & Dual');
  y = 34;

  doc.setFontSize(12);
  doc.text(`5. Solution optimale — Statut : ${result.status.toUpperCase()}`, 14, y);
  y += 6;
  y = addExplanationBox(doc, y, 'Justification mathématique', [
    result.status === 'optimal' || result.status === 'multiple'
      ? `Tous les coûts réduits c̄ₑᵀ sont ≥ 0 à l’itération finale. Par convexité du simplexe (Théorème 2.3.9), la solution est optimale globale : Z* = ${result.optimalZ.toDisplay(displayMode)} (convention min : z = ${result.optimalZMin.toDisplay(displayMode)}).`
      : result.status === 'unbounded'
        ? 'Tous les coefficients Pᵢ de la variable entrante sont ≤ 0 : la solution est non bornée.'
        : 'Aucune solution de base réalisable n’existe : le problème est infaisable.',
    result.alternativeOptima ? result.alternativeOptima.description : '',
  ]);

  const allEntries = Object.entries(result.optimalValues);
  const displayEntries =
    allEntries.length > 25
      ? allEntries.filter(([, v]) => !v.isZero())
      : allEntries;

  if (displayEntries.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [[allEntries.length > 25 ? 'Variables non nulles' : 'Variable', 'Valeur optimale']],
      body: displayEntries.map(([k, v]) => [k, v.toDisplay(displayMode)]),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [5, 150, 105] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  y = ensureSpace(doc, y, 35);
  doc.setFontSize(11);
  doc.text('7. Interprétation & Problème Dual (ajout hors cours)', 14, y);
  y += 6;
  doc.setFontSize(9);
  result.interpretation.slice(0, 20).forEach((line) => {
    y = ensureSpace(doc, y, 6);
    doc.text(`• ${line}`, 14, y, { maxWidth: 182 });
    y += 5;
  });

  if (result.dual.dualSolution) {
    y = ensureSpace(doc, y, 14);
    doc.setFontSize(9);
    doc.setTextColor(47, 75, 224);
    doc.text(
      `Prix duaux : ${result.dual.dualSolution
        .slice(0, 15)
        .map((v, i) => `${result.dual.dualVarNames[i]}=${v.toDisplay(displayMode)}`)
        .join(', ')}`,
      14,
      y,
      { maxWidth: 182 }
    );
    y += 8;
  }

  if (svgElement) {
    try {
      const svgData = new XMLSerializer().serializeToString(svgElement);
      const canvas = document.createElement('canvas');
      canvas.width = 520;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        ctx?.drawImage(img, 0, 0, 520, 360);
        URL.revokeObjectURL(url);
        const png = canvas.toDataURL('image/png');
        const imgY = ensureSpace(doc, y, 95);
        doc.addImage(png, 'PNG', 20, imgY, 130, 90);
        doc.save(`sommet-complet-${(input.title || 'solution').toLowerCase().replace(/\s+/g, '-')}.pdf`);
      };
      img.src = url;
      return;
    } catch {
      // Fallback sans image SVG
    }
  }

  doc.save(`sommet-complet-${(input.title || 'solution').toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

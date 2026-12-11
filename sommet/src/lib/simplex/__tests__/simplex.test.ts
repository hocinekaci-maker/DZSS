import { describe, expect, it } from 'vitest';
import { PDF_EXAMPLES } from '../examples';
import { Fraction } from '../fraction';
import { solveSimplex } from '../solver';

describe('Moteur Simplexe Exact (Conventions du PDF Hamam & Talbot)', () => {
  it('résout le problème de la nourriture pour chiens (Section 2.1)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'chiens')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('optimal');
    expect(res.optimalValues['B'].toNumber()).toBe(250);
    expect(res.optimalValues['W'].toNumber()).toBe(100);
    expect(res.optimalZ.toNumber()).toBe(3800);
    expect(res.graphical2D).toBeDefined();
    expect(res.graphical2D!.feasiblePolygon.length).toBeGreaterThanOrEqual(4);
  });

  it('résout l’ébénisterie en 3 itérations exactes (Section 2.3.8)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'ebenisterie')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('optimal');
    expect(res.iterations.length).toBe(3);
    expect(res.iterations[0].enteringName).toBe('x1');
    expect(res.iterations[0].leavingName).toBe('x6');
    expect(res.iterations[1].enteringName).toBe('x3');
    expect(res.iterations[1].leavingName).toBe('x5');
    expect(res.optimalValues['x1'].toNumber()).toBe(2);
    expect(res.optimalValues['x2'].toNumber()).toBe(0);
    expect(res.optimalValues['x3'].toNumber()).toBe(8);
    expect(res.optimalZMin.toNumber()).toBe(-280);
    expect(res.optimalZ.toNumber()).toBe(280);
  });

  it('résout l’exemple 2.7 avec coûts réduits (1/3, 1/3)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'exemple-2-7')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('optimal');
    expect(res.optimalValues['x1'].toNumber()).toBe(2);
    expect(res.optimalValues['x2'].toNumber()).toBe(1);
    const last = res.iterations[res.iterations.length - 1];
    expect(last.reducedCosts.map((c) => c.toString())).toEqual(['1/3', '1/3']);
  });

  it('résout l’exemple 2.5 avec contraintes >=, <=, = (Deux Phases)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'exemple-2-5')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('optimal');
    expect(res.standardForm.methodUsed).toBe('two-phase');
    // Vérifie la satisfaction des contraintes originales
    const x1 = res.optimalValues['x1'];
    const x2 = res.optimalValues['x2'];
    const x3 = res.optimalValues['x3'];
    expect(x2.mul(Fraction.from(2)).sub(x3).gte(Fraction.from(4))).toBe(true);
    expect(x1.sub(x2.mul(Fraction.from(2))).lte(Fraction.from(3))).toBe(true);
    expect(x1.sub(x2.mul(Fraction.from(3))).add(x3.mul(Fraction.from(4))).eq(Fraction.from(5))).toBe(true);
  });

  it('résout l’exemple 2.5 avec Grand M (option hors cours)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'exemple-2-5')!;
    const res = solveSimplex({ ...ex.input, initMethod: 'big-m' });
    expect(res.status).toBe('optimal');
    expect(res.standardForm.methodUsed).toBe('big-m');
  });

  it('détecte les solutions multiples (Ébénisterie table = 35€)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'ebenisterie-multiple')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('multiple');
    expect(res.optimalZ.toNumber()).toBe(280);
    expect(res.alternativeOptima).toBeDefined();
    expect(res.alternativeOptima!.vertex2['x2'].toString()).toBe('8/5');
    expect(res.alternativeOptima!.vertex2['x3'].toString()).toBe('56/5');
  });

  it('détecte une solution non bornée (Boulangerie, Section 3.1.3)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'boulangerie')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('unbounded');
  });

  it('détecte un problème dégénéré (Section 3.1.4)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'degenere')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('optimal');
    expect(res.isDegenerate).toBe(true);
    expect(res.optimalValues['x1'].toNumber()).toBe(3);
    expect(res.optimalValues['x2'].toNumber()).toBe(3);
    expect(res.optimalZ.toNumber()).toBe(-21);
  });

  it('détecte un problème infaisable (Section 3.1.5)', () => {
    const ex = PDF_EXAMPLES.find((e) => e.id === 'infaisable')!;
    const res = solveSimplex(ex.input);
    expect(res.status).toBe('infeasible');
  });
});

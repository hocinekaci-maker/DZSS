'use client';

import { Play, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { PDF_EXAMPLES } from '@/lib/simplex/examples';
import { ConstraintOp, InitMethod, ProblemInput } from '@/lib/simplex/types';
import { MathTex } from './MathTex';

interface ProblemFormProps {
  value: ProblemInput;
  onChange: (next: ProblemInput) => void;
  onSolve: () => void;
}

function isValidNumberToken(val: string | number): boolean {
  const s = String(val).trim().replace(',', '.');
  if (!s) return false;
  return /^-?\d+(\.\d+)?(\/\d+)?$/.test(s);
}

export function ProblemForm({ value, onChange, onSolve }: ProblemFormProps) {
  const n = value.objectiveCoeffs.length;
  const m = value.constraints.length;

  const setNumVars = (nextN: number) => {
    const clamped = Math.max(1, Math.min(8, nextN));
    const nextNames = Array.from({ length: clamped }, (_, i) => `x${i + 1}`);
    const nextObj = Array.from({ length: clamped }, (_, i) => value.objectiveCoeffs[i] ?? 0);
    const nextConstraints = value.constraints.map((c) => ({
      ...c,
      coeffs: Array.from({ length: clamped }, (_, i) => c.coeffs[i] ?? 0),
    }));
    onChange({
      ...value,
      variableNames: nextNames,
      objectiveCoeffs: nextObj,
      constraints: nextConstraints,
    });
  };

  const addConstraint = () => {
    onChange({
      ...value,
      constraints: [
        ...value.constraints,
        { coeffs: Array(n).fill(0), op: '<=', rhs: 0 },
      ],
    });
  };

  const removeConstraint = (idx: number) => {
    if (m <= 1) return;
    onChange({
      ...value,
      constraints: value.constraints.filter((_, i) => i !== idx),
    });
  };

  const validationErrors = useMemo(() => {
    const errs: string[] = [];
    if (value.objectiveCoeffs.some((c) => !isValidNumberToken(c))) {
      errs.push('Un coefficient de la fonction objectif est invalide.');
    }
    value.constraints.forEach((c, idx) => {
      if (c.coeffs.some((v) => !isValidNumberToken(v)) || !isValidNumberToken(c.rhs)) {
        errs.push(`Contrainte C${idx + 1} : valeur numérique invalide.`);
      }
    });
    return errs;
  }, [value]);

  const latexPreview = useMemo(() => {
    const vNames = value.variableNames || Array.from({ length: n }, (_, i) => `x_{${i + 1}}`);
    const fmtVar = (s: string) => s.replace(/(\d+)$/, '_{$1}');
    const objStr = value.objectiveCoeffs
      .map((c, i) => `${i > 0 && !String(c).startsWith('-') ? '+' : ''}${c}${fmtVar(vNames[i])}`)
      .join(' ');
    const cLines = value.constraints
      .map((c) => {
        const lhs = c.coeffs
          .map((v, i) => `${i > 0 && !String(v).startsWith('-') ? '+' : ''}${v}${fmtVar(vNames[i])}`)
          .join(' ');
        const opTex = c.op === '<=' ? '\\le' : c.op === '>=' ? '\\ge' : '=';
        return `${lhs} ${opTex} ${c.rhs}`;
      })
      .join(' \\\\ ');
    const nonNeg = `${vNames.map(fmtVar).join(', ')} \\ge 0`;
    return `\\begin{aligned} ${value.objective === 'max' ? '\\max' : '\\min'} \\; z &= ${objStr} \\\\ \\text{s.c.} \\quad & ${cLines} \\\\ & ${nonNeg} \\end{aligned}`;
  }, [value, n]);

  const hasNonTrivial = value.constraints.some((c) => c.op !== '<=' || Number(c.rhs) < 0);

  return (
    <div className="space-y-6">
      {/* Exemples du PDF prêts à charger */}
      <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#5B647D] dark:text-[#94A3B8]">
          Exemples du cours (Hamam &amp; Talbot) prêts à charger
        </div>
        <div className="flex flex-wrap gap-2">
          {PDF_EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => onChange(ex.input)}
              className="px-3 py-1.5 rounded-xl text-xs font-medium border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] hover:border-[#2F4BE0] hover:text-[#2F4BE0] transition"
              title={ex.description}
            >
              {ex.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Formulaire */}
        <div className="lg:col-span-7 bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-6 space-y-5">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Titre du problème</label>
              <input
                type="text"
                value={value.title || ''}
                onChange={(e) => onChange({ ...value, title: e.target.value })}
                placeholder="Ex. Ébénisterie"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Optimisation</label>
              <select
                value={value.objective}
                onChange={(e) =>
                  onChange({ ...value, objective: e.target.value as 'max' | 'min' })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-xs font-semibold"
              >
                <option value="max">Maximiser (max Z)</option>
                <option value="min">Minimiser (min Z)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Variables (n)</label>
              <input
                type="number"
                min={1}
                max={8}
                value={n}
                onChange={(e) => setNumVars(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-xs font-mono"
              />
            </div>
          </div>

          {/* Fonction objectif */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5B647D] dark:text-[#94A3B8]">
              Fonction Objectif
            </label>
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] font-mono text-xs">
              <span className="font-bold text-[#2F4BE0]">Z =</span>
              {value.objectiveCoeffs.map((coeff, j) => (
                <span key={j} className="flex items-center gap-1">
                  {j > 0 && <span>+</span>}
                  <input
                    type="text"
                    value={String(coeff)}
                    onChange={(e) => {
                      const next = [...value.objectiveCoeffs];
                      next[j] = e.target.value;
                      onChange({ ...value, objectiveCoeffs: next });
                    }}
                    className="w-14 px-2 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] text-center"
                  />
                  <span>{(value.variableNames && value.variableNames[j]) || `x${j + 1}`}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Contraintes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-[#5B647D] dark:text-[#94A3B8]">
                Contraintes (variables ≥ 0 implicites)
              </label>
              <button
                type="button"
                onClick={addConstraint}
                className="px-2.5 py-1 rounded-lg bg-[#2F4BE0]/10 text-[#2F4BE0] text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter
              </button>
            </div>
            <div className="space-y-2 font-mono text-xs">
              {value.constraints.map((c, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48]"
                >
                  <span className="text-[#5B647D] mr-1">C{i + 1}:</span>
                  {c.coeffs.map((val, j) => (
                    <span key={j} className="flex items-center gap-1">
                      {j > 0 && <span>+</span>}
                      <input
                        type="text"
                        value={String(val)}
                        onChange={(e) => {
                          const nextC = [...value.constraints];
                          const nextRow = [...nextC[i].coeffs];
                          nextRow[j] = e.target.value;
                          nextC[i] = { ...nextC[i], coeffs: nextRow };
                          onChange({ ...value, constraints: nextC });
                        }}
                        className="w-12 px-1.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] text-center"
                      />
                      <span>{(value.variableNames && value.variableNames[j]) || `x${j + 1}`}</span>
                    </span>
                  ))}
                  <select
                    value={c.op}
                    onChange={(e) => {
                      const nextC = [...value.constraints];
                      nextC[i] = { ...nextC[i], op: e.target.value as ConstraintOp };
                      onChange({ ...value, constraints: nextC });
                    }}
                    className="px-2 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B]"
                  >
                    <option value="<=">≤</option>
                    <option value=">=">≥</option>
                    <option value="=">=</option>
                  </select>
                  <input
                    type="text"
                    value={String(c.rhs)}
                    onChange={(e) => {
                      const nextC = [...value.constraints];
                      nextC[i] = { ...nextC[i], rhs: e.target.value };
                      onChange({ ...value, constraints: nextC });
                    }}
                    className="w-14 px-1.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] text-center"
                  />
                  {m > 1 && (
                    <button
                      type="button"
                      onClick={() => removeConstraint(i)}
                      className="ml-auto text-rose-500 hover:text-rose-700 p-1"
                      aria-label="Supprimer contrainte"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {hasNonTrivial && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                Contraintes ≥ ou = détectées (ajout hors cours)
              </div>
              <div className="flex items-center gap-3">
                <span>Méthode d’initialisation :</span>
                <select
                  value={value.initMethod || 'auto'}
                  onChange={(e) =>
                    onChange({ ...value, initMethod: e.target.value as InitMethod })
                  }
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white dark:bg-[#13192B]"
                >
                  <option value="auto">Deux Phases (recommandé)</option>
                  <option value="big-m">Grands M (M = 1000)</option>
                </select>
              </div>
            </div>
          )}

          {validationErrors.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-1">
              {validationErrors.map((e, i) => (
                <div key={i}>• {e}</div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onSolve}
            disabled={validationErrors.length > 0}
            className="w-full py-3 rounded-xl bg-[#2F4BE0] hover:bg-[#233BC0] text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-40"
          >
            <Play className="w-4 h-4" /> Résoudre étape par étape
          </button>
        </div>

        {/* Aperçu LaTeX en temps réel */}
        <div className="lg:col-span-5 bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-6 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-[#E2E6F3] dark:border-[#232D48] pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5B647D] dark:text-[#94A3B8]">
              Aperçu mathématique (LaTeX)
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                validationErrors.length === 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {validationErrors.length === 0 ? '✓ Modèle valide' : 'Erreur de saisie'}
            </span>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] overflow-x-auto text-sm">
            <MathTex tex={latexPreview} block />
          </div>
        </div>
      </div>
    </div>
  );
}

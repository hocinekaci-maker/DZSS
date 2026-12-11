'use client';

import { useState } from 'react';
import { Fraction } from '@/lib/simplex/fraction';
import { SimplexIterationSnapshot, StandardFormData } from '@/lib/simplex/types';

interface SimplexIterationViewProps {
  iteration: SimplexIterationSnapshot;
  standardForm: StandardFormData;
  displayMode: 'fraction' | 'decimal';
  viewMode: 'tableau' | 'matrix';
  onViewModeChange: (m: 'tableau' | 'matrix') => void;
  yourTurnMode: boolean;
  yourTurnSolved: boolean;
  onYourTurnSubmit: (correct: boolean) => void;
  animatePivot: boolean;
}

function MatrixBox({
  label,
  rows,
  displayMode,
}: {
  label: string;
  rows: Fraction[][];
  displayMode: 'fraction' | 'decimal';
}) {
  const cols = rows[0]?.length ?? 0;
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold text-[#5B647D] dark:text-[#94A3B8]">
        {label}
      </div>
      <div
        className="matrix-bracket inline-grid gap-x-3 gap-y-1 font-mono text-xs text-center"
        style={{ gridTemplateColumns: `repeat(${Math.max(cols, 1)}, minmax(28px, auto))` }}
      >
        {rows.flatMap((row, r) =>
          row.map((cell, c) => (
            <span key={`${r}-${c}`} className="tabular-nums">
              {cell.toDisplay(displayMode)}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function SimplexIterationView({
  iteration,
  standardForm,
  displayMode,
  viewMode,
  onViewModeChange,
  yourTurnMode,
  yourTurnSolved,
  onYourTurnSubmit,
  animatePivot,
}: SimplexIterationViewProps) {
  const [selectedEnter, setSelectedEnter] = useState<string>('');
  const [selectedLeave, setSelectedLeave] = useState<string>('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const hideAnswer =
    yourTurnMode && !yourTurnSolved && iteration.status === 'iterate';

  const activeNames = [
    ...iteration.basicNames,
    ...iteration.nonBasicNames,
  ];
  // Ordonner selon std.varNames pour une lecture naturelle
  const orderedIndices = [...iteration.basicIndices, ...iteration.nonBasicIndices].sort(
    (a, b) => a - b
  );
  const allColsCombined = [...iteration.basicIndices, ...iteration.nonBasicIndices];

  const handleCheckYourTurn = () => {
    if (!selectedEnter || !selectedLeave) return;
    const ok =
      selectedEnter === iteration.enteringName &&
      selectedLeave === iteration.leavingName;
    if (ok) {
      setFeedback({
        ok: true,
        msg: `Exact ! ${iteration.enteringName} entre (c̄ le plus négatif) et ${iteration.leavingName} sort (plus petit ratio positif). +10 pts de maîtrise !`,
      });
      onYourTurnSubmit(true);
    } else {
      setFeedback({
        ok: false,
        msg: `Pas tout à fait : la variable entrante est ${iteration.enteringName} (c̄ le plus négatif) et la sortante est ${iteration.leavingName} (plus petit ratio b̄ᵢ/Pᵢ avec Pᵢ > 0).`,
      });
      onYourTurnSubmit(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* En-tête de l'itération + sélecteur de vue */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="font-display text-lg font-bold">
            Itération {iteration.index} — VB = {'{'}
            {iteration.basicNames.join(', ')}
            {'}'}
          </h3>
          {iteration.isOutOfCourseMethod && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
              Phase {iteration.phase} · Ajout hors cours
            </span>
          )}
          {iteration.isDegenerate && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
              Base dégénérée (b̄ᵢ = 0)
            </span>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] p-1 text-xs">
          <button
            onClick={() => onViewModeChange('tableau')}
            className={`px-3 py-1 rounded-lg font-semibold transition ${
              viewMode === 'tableau'
                ? 'bg-[#2F4BE0] text-white shadow-sm'
                : 'text-[#5B647D] dark:text-[#94A3B8]'
            }`}
          >
            (a) Tableau simplexe
          </button>
          <button
            onClick={() => onViewModeChange('matrix')}
            className={`px-3 py-1 rounded-lg font-semibold transition ${
              viewMode === 'matrix'
                ? 'bg-[#2F4BE0] text-white shadow-sm'
                : 'text-[#5B647D] dark:text-[#94A3B8]'
            }`}
          >
            (b) Détail matriciel (PDF)
          </button>
        </div>
      </div>

      {/* Mode Défi "À vous de jouer" */}
      {hideAnswer && (
        <div className="p-4 rounded-2xl border-2 border-[#2F4BE0]/40 bg-[#2F4BE0]/5 space-y-3">
          <div className="font-display font-bold text-sm text-[#2F4BE0]">
            🎯 Mode « À vous de jouer » — Trouvez le pivot !
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Variable entrante (c̄ le plus négatif) :</label>
              <select
                value={selectedEnter}
                onChange={(e) => setSelectedEnter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B]"
              >
                <option value="">-- Choisir --</option>
                {iteration.nonBasicNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Variable sortante (plus petit ratio &gt; 0) :</label>
              <select
                value={selectedLeave}
                onChange={(e) => setSelectedLeave(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B]"
              >
                <option value="">-- Choisir --</option>
                {iteration.basicNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            onClick={handleCheckYourTurn}
            disabled={!selectedEnter || !selectedLeave}
            className="px-4 py-2 rounded-xl bg-[#2F4BE0] text-white text-xs font-semibold disabled:opacity-40"
          >
            Valider mon choix
          </button>
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-medium ${
                feedback.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {feedback.msg}
            </div>
          )}
        </div>
      )}

      {/* VUE (a) : TABLEAU SIMPLEXE (Maquette A) */}
      {viewMode === 'tableau' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B]">
          <table className="w-full text-xs font-mono border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#151A2D] text-[#5B647D] dark:text-[#94A3B8]">
                <th className="py-2.5 px-3 text-left font-sans">VB</th>
                {orderedIndices.map((colIdx) => {
                  const name = standardForm.varNames[colIdx];
                  const isEnter = !hideAnswer && name === iteration.enteringName;
                  return (
                    <th
                      key={colIdx}
                      className={`py-2.5 px-3 text-center ${
                        isEnter
                          ? 'bg-[#2F4BE0]/10 text-[#2F4BE0] font-bold'
                          : ''
                      }`}
                    >
                      {isEnter && <span className="block text-[10px]">↓ Pivot</span>}
                      {name}
                    </th>
                  );
                })}
                <th className="py-2.5 px-3 text-center font-bold">b̄</th>
                <th className="py-2.5 px-3 text-center">Ratio b̄/P</th>
              </tr>
            </thead>
            <tbody>
              {iteration.basicNames.map((bName, r) => {
                const isLeave = !hideAnswer && bName === iteration.leavingName;
                const ratioVal = iteration.ratios ? iteration.ratios[r] : null;
                return (
                  <tr
                    key={r}
                    className={`border-b border-[#E2E6F3] dark:border-[#232D48] transition-colors ${
                      isLeave ? 'bg-amber-50/70 dark:bg-amber-900/20' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {isLeave && <span className="text-amber-600 mr-1">→</span>}
                      {bName}
                    </td>
                    {orderedIndices.map((colIdx) => {
                      const posInCombined = allColsCombined.indexOf(colIdx);
                      const cell = iteration.tableauRows[r][posInCombined];
                      const isEnterCol =
                        !hideAnswer &&
                        standardForm.varNames[colIdx] === iteration.enteringName;
                      const isPivotCell = isLeave && isEnterCol;
                      return (
                        <td
                          key={colIdx}
                          className={`py-2.5 px-3 text-center tabular-nums ${
                            isPivotCell
                              ? `bg-amber-200 dark:bg-amber-700/60 text-[#151A2D] dark:text-white font-extrabold rounded ${
                                  animatePivot ? 'pivot-pulse ring-2 ring-amber-500' : ''
                                }`
                              : isEnterCol
                                ? 'bg-[#2F4BE0]/5'
                                : ''
                          }`}
                        >
                          {cell.toDisplay(displayMode)}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                      {iteration.bBar[r].toDisplay(displayMode)}
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums text-[#5B647D] dark:text-[#94A3B8]">
                      {hideAnswer
                        ? '?'
                        : iteration.ratios
                          ? ratioVal === null
                            ? '∞ (non crit.)'
                            : ratioVal.toDisplay(displayMode)
                          : '—'}
                    </td>
                  </tr>
                );
              })}
              {/* Ligne des coûts réduits */}
              <tr className="bg-[#F7F8FC] dark:bg-[#151A2D] font-bold">
                <td className="py-2.5 px-3 font-sans text-[#2F4BE0]">c̄ⱼ (coûts réd.)</td>
                {orderedIndices.map((colIdx) => {
                  const posInCombined = allColsCombined.indexOf(colIdx);
                  const rc = iteration.fullReducedCosts[posInCombined];
                  const isEnterCol =
                    !hideAnswer &&
                    standardForm.varNames[colIdx] === iteration.enteringName;
                  return (
                    <td
                      key={colIdx}
                      className={`py-2.5 px-3 text-center tabular-nums ${
                        isEnterCol
                          ? 'text-[#2F4BE0] bg-[#2F4BE0]/10'
                          : rc.isNeg()
                            ? 'text-rose-600'
                            : ''
                      }`}
                    >
                      {rc.toDisplay(displayMode)}
                    </td>
                  );
                })}
                <td className="py-2.5 px-3 text-center text-[#059669]" colSpan={2}>
                  z = {iteration.zDisplay.toDisplay(displayMode)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* VUE (b) : DÉTAIL MATRICIEL (PDF) */}
      {viewMode === 'matrix' && (
        <div className="p-5 rounded-2xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] space-y-5 overflow-x-auto">
          <div className="flex flex-wrap gap-6 items-start">
            <MatrixBox label="B =" rows={iteration.B} displayMode={displayMode} />
            <MatrixBox label="B⁻¹ =" rows={iteration.BInv} displayMode={displayMode} />
            <MatrixBox
              label="b̄ = B⁻¹b ="
              rows={iteration.bBar.map((v) => [v])}
              displayMode={displayMode}
            />
            <MatrixBox
              label={`E (${iteration.nonBasicNames.join(', ')}) =`}
              rows={iteration.E}
              displayMode={displayMode}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E6F3] dark:border-[#232D48] text-xs font-mono">
            <div>
              <div className="font-sans font-semibold text-[#5B647D] dark:text-[#94A3B8] mb-1">
                Coûts réduits c̄ₑᵀ = cₑᵀ − c_bᵀ B⁻¹ E :
              </div>
              <div className="flex flex-wrap gap-2">
                {iteration.nonBasicNames.map((name, idx) => (
                  <span
                    key={name}
                    className={`px-2 py-1 rounded border ${
                      !hideAnswer && name === iteration.enteringName
                        ? 'bg-[#2F4BE0]/15 border-[#2F4BE0] text-[#2F4BE0] font-bold'
                        : 'bg-white dark:bg-[#13192B] border-[#E2E6F3] dark:border-[#232D48]'
                    }`}
                  >
                    {name}: {iteration.reducedCosts[idx].toDisplay(displayMode)}
                  </span>
                ))}
              </div>
            </div>

            {!hideAnswer && iteration.P && iteration.ratios && (
              <div>
                <div className="font-sans font-semibold text-[#5B647D] dark:text-[#94A3B8] mb-1">
                  P = B⁻¹Aₗ et ratios b̄ / P :
                </div>
                <div className="flex flex-wrap gap-2">
                  {iteration.basicNames.map((bName, i) => (
                    <span
                      key={bName}
                      className={`px-2 py-1 rounded border ${
                        bName === iteration.leavingName
                          ? 'bg-amber-100 border-amber-400 text-amber-900 font-bold'
                          : 'bg-white dark:bg-[#13192B] border-[#E2E6F3] dark:border-[#232D48]'
                      }`}
                    >
                      {bName}: P={iteration.P![i].toDisplay(displayMode)}, ratio=
                      {iteration.ratios![i] === null
                        ? '∞'
                        : iteration.ratios![i]!.toDisplay(displayMode)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blocs pédagogiques "Pourquoi xᵢ entre ? / Pourquoi xⱼ sort ?" */}
      {!hideAnswer && (
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="p-4 rounded-xl border border-[#2F4BE0]/25 bg-[#2F4BE0]/5 space-y-1">
            <div className="font-display font-bold text-[#2F4BE0]">
              {iteration.enteringName
                ? `Pourquoi ${iteration.enteringName} entre ?`
                : 'Pourquoi l’algorithme s’arrête ?'}
            </div>
            <p className="text-[#151A2D] dark:text-[#E2E8F0] leading-relaxed">
              {iteration.whyEnter}
            </p>
          </div>
          <div className="p-4 rounded-xl border border-amber-500/25 bg-amber-500/5 space-y-1">
            <div className="font-display font-bold text-amber-700 dark:text-amber-400">
              {iteration.leavingName
                ? `Pourquoi ${iteration.leavingName} sort ?`
                : 'Critère de sortie'}
            </div>
            <p className="text-[#151A2D] dark:text-[#E2E8F0] leading-relaxed">
              {iteration.whyLeave}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

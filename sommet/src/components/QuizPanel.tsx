'use client';

import { useState } from 'react';
import { SimplexResult } from '@/lib/simplex/types';

interface QuizPanelProps {
  result: SimplexResult;
  onComplete: (scoreDelta: number) => void;
}

export function QuizPanel({ result, onComplete }: QuizPanelProps) {
  const firstIter = result.iterations[0];
  const [q1, setQ1] = useState('');
  const [q2, setQ2] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const expectedEnter = firstIter?.enteringName || 'aucune';
  const expectedStatus = result.status;

  const handleSubmit = () => {
    let pts = 0;
    if (q1 === expectedEnter) pts += 15;
    if (q2 === expectedStatus) pts += 15;
    setSubmitted(true);
    onComplete(pts);
  };

  return (
    <div className="p-6 rounded-2xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] space-y-5">
      <div>
        <h3 className="font-display text-lg font-bold">Mini-quiz de compréhension</h3>
        <p className="text-xs text-[#5B647D] dark:text-[#94A3B8]">
          Validez vos acquis sur ce problème pour augmenter votre score de maîtrise.
        </p>
      </div>

      <div className="space-y-4 text-xs">
        <div className="space-y-2">
          <div className="font-semibold">
            1. Quelle variable est entrée en base à la première itération (selon le critère c̄ le plus négatif) ?
          </div>
          <div className="flex flex-wrap gap-2">
            {[...firstIter.nonBasicNames, 'aucune'].map((opt) => (
              <button
                key={opt}
                onClick={() => !submitted && setQ1(opt)}
                className={`px-3 py-1.5 rounded-lg border font-mono ${
                  q1 === opt
                    ? 'bg-[#2F4BE0] text-white border-[#2F4BE0]'
                    : 'bg-[#F7F8FC] dark:bg-[#0B0F1A] border-[#E2E6F3] dark:border-[#232D48]'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-semibold">
            2. Quel est le statut final détecté par l’algorithme pour ce problème ?
          </div>
          <div className="flex flex-wrap gap-2">
            {(['optimal', 'multiple', 'unbounded', 'infeasible'] as const).map((st) => (
              <button
                key={st}
                onClick={() => !submitted && setQ2(st)}
                className={`px-3 py-1.5 rounded-lg border ${
                  q2 === st
                    ? 'bg-[#2F4BE0] text-white border-[#2F4BE0]'
                    : 'bg-[#F7F8FC] dark:bg-[#0B0F1A] border-[#E2E6F3] dark:border-[#232D48]'
                }`}
              >
                {st === 'optimal'
                  ? 'Solution unique'
                  : st === 'multiple'
                    ? 'Solutions multiples'
                    : st === 'unbounded'
                      ? 'Non bornée'
                      : 'Infaisable'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!submitted ? (
        <button
          onClick={handleSubmit}
          disabled={!q1 || !q2}
          className="px-5 py-2.5 rounded-xl bg-[#2F4BE0] text-white text-xs font-semibold disabled:opacity-40"
        >
          Vérifier mes réponses
        </button>
      ) : (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
          <div className="font-bold text-emerald-800 dark:text-emerald-300">
            Score obtenu : {(q1 === expectedEnter ? 15 : 0) + (q2 === expectedStatus ? 15 : 0)} / 30 pts
          </div>
          <div>Réponse 1 attendue : <strong className="font-mono">{expectedEnter}</strong></div>
          <div>Réponse 2 attendue : <strong>{expectedStatus}</strong></div>
        </div>
      )}
    </div>
  );
}

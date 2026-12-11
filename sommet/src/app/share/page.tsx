'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { SolverWorkspace } from '@/components/SolverWorkspace';
import { solveSimplex } from '@/lib/simplex/solver';
import { ProblemInput } from '@/lib/simplex/types';

function ShareContent() {
  const params = useSearchParams();
  const encoded = params.get('p');

  const parsed = useMemo(() => {
    if (!encoded) return null;
    try {
      const json = decodeURIComponent(escape(atob(encoded)));
      const input = JSON.parse(json) as ProblemInput;
      const result = solveSimplex(input);
      return { input, result };
    } catch {
      return null;
    }
  }, [encoded]);

  if (!parsed) {
    return (
      <div className="max-w-xl mx-auto mt-16 p-6 rounded-2xl bg-white border border-[#E2E6F3] text-center text-sm">
        Lien de partage invalide ou expiré.
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-4">
      <div className="flex items-center justify-between bg-[#151A2D] text-white px-5 py-3 rounded-2xl">
        <div className="font-display font-bold">
          Sommet — Résolution partagée (Lecture seule)
        </div>
        <a href="/" className="text-xs underline text-[#93C5FD]">
          Ouvrir Sommet
        </a>
      </div>
      <SolverWorkspace
        input={parsed.input}
        result={parsed.result}
        userIdentifier="shared-viewer"
        onMasteryDelta={() => {}}
        readOnly
      />
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs">Chargement...</div>}>
      <ShareContent />
    </Suspense>
  );
}

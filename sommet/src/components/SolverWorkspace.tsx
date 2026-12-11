'use client';

import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { exportFullPdf, exportStepPdf } from '@/lib/pdf/exportPdf';
import { ProblemInput, SimplexResult } from '@/lib/simplex/types';
import { AssistantPanel } from './AssistantPanel';
import { GraphicalPolygon } from './GraphicalPolygon';
import { MathTex } from './MathTex';
import { QuizPanel } from './QuizPanel';
import { SimplexIterationView } from './SimplexIterationView';

interface SolverWorkspaceProps {
  input: ProblemInput;
  result: SimplexResult;
  userIdentifier: string;
  onMasteryDelta: (pts: number) => void;
  readOnly?: boolean;
}

const STEPS = [
  { id: 1, label: '1. Énoncé & Modèle' },
  { id: 2, label: '2. Forme standard' },
  { id: 3, label: '3. Base initiale' },
  { id: 4, label: '4. Itérations' },
  { id: 5, label: '5. Optimum' },
  { id: 6, label: '6. Graphique 2D' },
  { id: 7, label: '7. Interprétation & Dual' },
  { id: 8, label: '8. Quiz & Bilan' },
];

export function SolverWorkspace({
  input,
  result,
  userIdentifier,
  onMasteryDelta,
  readOnly = false,
}: SolverWorkspaceProps) {
  const [step, setStep] = useState(1);
  const [iterIdx, setIterIdx] = useState(0);
  const [displayMode, setDisplayMode] = useState<'fraction' | 'decimal'>('fraction');
  const [viewMode, setViewMode] = useState<'tableau' | 'matrix'>('tableau');
  const [pedagogyLevel, setPedagogyLevel] = useState<'quick' | 'detailed'>('quick');
  const [yourTurnMode, setYourTurnMode] = useState(false);
  const [solvedIters, setSolvedIters] = useState<Record<number, boolean>>({});
  const [animatePivot, setAnimatePivot] = useState(true);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const currentIter = result.iterations[iterIdx] || result.iterations[0];
  const yourTurnLocked =
    step === 4 &&
    yourTurnMode &&
    !solvedIters[iterIdx] &&
    currentIter?.status === 'iterate';

  // Contexte exact envoyé à l'Assistant Claude à chaque question
  const contextSummary = useMemo(() => {
    const it = currentIter;
    return [
      `Problème : ${input.title || 'Sans titre'} (${input.objective.toUpperCase()})`,
      `Forme standard : ${result.standardForm.objectiveText}`,
      `Étape affichée : ${STEPS.find((s) => s.id === step)?.label}`,
      `Statut global : ${result.status}`,
      it
        ? `Itération ${it.index} (Phase ${it.phase}) | VB = {${it.basicNames.join(', ')}} | VHB = {${it.nonBasicNames.join(', ')}}`
        : '',
      it ? `b̄ = [${it.bBar.map((v) => v.toDisplay(displayMode)).join(', ')}]` : '',
      it
        ? `Coûts réduits c̄ₑ = [${it.reducedCosts.map((v) => v.toDisplay(displayMode)).join(', ')}]`
        : '',
      it && it.enteringName && !yourTurnLocked
        ? `Variable entrante = ${it.enteringName}, sortante = ${it.leavingName || 'aucune'}`
        : '',
      it && it.ratios && !yourTurnLocked
        ? `Ratios = [${it.ratios.map((r) => (r ? r.toDisplay(displayMode) : '∞')).join(', ')}]`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [input, result, step, currentIter, displayMode, yourTurnLocked]);

  const handleShare = () => {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(input))));
    const url = `${window.location.origin}/share?p=${encodeURIComponent(encoded)}`;
    navigator.clipboard?.writeText(url);
    setShareToast('Lien lecture seule copié dans le presse-papiers !');
    setTimeout(() => setShareToast(null), 3500);
  };

  // Contenu du bloc "Pourquoi on fait ça ?" selon l'étape
  const whyBlock = useMemo(() => {
    if (step === 1) {
      return {
        quick: 'On formalise le problème réel sous forme P₀ : fonction objectif linéaire et contraintes.',
        detailed:
          'La modélisation P₀ identifie les variables de décision positives xᵢ ≥ 0, le critère à optimiser (max ou min) et les contraintes linéaires.',
      };
    }
    if (step === 2) {
      return {
        quick:
          'Le simplexe du cours opère uniquement sur des égalités Ax = b et une minimisation min cᵀx.',
        detailed:
          'Conformément à la Proposition 2.3.1, chaque contrainte ≤ reçoit une variable de manque (+), chaque contrainte ≥ une variable d’excès (−), et max z devient min (−z).',
      };
    }
    if (step === 3) {
      return {
        quick:
          'On choisit une base initiale réalisable (SBR) vérifiant B⁻¹b ≥ 0 pour démarrer sur un sommet du polytope.',
        detailed:
          result.standardForm.usesArtificialVars
            ? 'Aucune base triviale n’existe à cause des contraintes ≥ ou =. On ajoute des variables artificielles (ajout hors cours : Deux Phases / Grand M).'
            : 'La base triviale formée des variables d’écart donne B = I et b̄ = b ≥ 0 immédiatement.',
      };
    }
    if (step === 4 && currentIter) {
      return {
        quick: currentIter.explanationQuick,
        detailed: currentIter.explanationDetailed,
      };
    }
    if (step === 5) {
      return {
        quick:
          'Lorsque tous les coûts réduits c̄ⱼ ≥ 0, aucun déplacement le long d’une arête ne peut diminuer z.',
        detailed:
          'Par convexité du simplexe (Théorème 2.3.9), tout optimum local en un sommet est global. On convertit ensuite z_min en Z_max si le problème initial était une maximisation.',
      };
    }
    if (step === 6) {
      return {
        quick:
          'En 2 dimensions, chaque base réalisable correspond à un sommet du polygone convexe.',
        detailed:
          'Le simplexe se déplace le long des arêtes du polygone (sommet par sommet) en améliorant la droite d’iso-profit P = cste jusqu’au sommet extrême.',
      };
    }
    if (step === 7) {
      return {
        quick:
          'Les variables d’écart nulles indiquent les ressources saturées ; le dual donne les prix marginaux (ajout hors cours).',
        detailed:
          'Une variable d’écart sᵢ > 0 indique une ressource non entièrement consommée. Le problème Dual (section 3.3, ajout hors cours) associe un prix dual yᵢ à chaque contrainte.',
      };
    }
    return {
      quick: 'Vérifiez votre compréhension des critères d’entrée, de sortie et d’optimalité.',
      detailed: 'Répondez aux questions ci-contre pour consolider votre score de maîtrise.',
    };
  }, [step, result, currentIter]);

  return (
    <div className="space-y-4">
      {/* Barre d'outils supérieure */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() =>
              setDisplayMode((m) => (m === 'fraction' ? 'decimal' : 'fraction'))
            }
            className="px-3 py-1.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] font-semibold"
          >
            {displayMode === 'fraction' ? 'Fractions exactes' : 'Affichage décimal'}
          </button>

          {!readOnly && step === 4 && (
            <>
              <button
                onClick={() => setYourTurnMode((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border font-semibold transition ${
                  yourTurnMode
                    ? 'bg-[#2F4BE0] text-white border-[#2F4BE0]'
                    : 'bg-[#F7F8FC] dark:bg-[#0B0F1A] border-[#E2E6F3] dark:border-[#232D48]'
                }`}
              >
                🎯 À vous de jouer
              </button>
              <button
                onClick={() => setAnimatePivot((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border font-semibold transition ${
                  animatePivot
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-[#F7F8FC] dark:bg-[#0B0F1A] border-[#E2E6F3] dark:border-[#232D48]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                Animation pivot
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!readOnly && (
            <button
              onClick={handleShare}
              className="px-3 py-1.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] hover:border-[#2F4BE0] font-semibold flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" /> Partager
            </button>
          )}
          <button
            onClick={() =>
              exportStepPdf(
                step,
                STEPS.find((s) => s.id === step)?.label || '',
                input,
                result,
                displayMode
              )
            }
            className="px-3 py-1.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] hover:border-[#2F4BE0] font-semibold flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF étape
          </button>
          <button
            onClick={() => exportFullPdf(input, result, displayMode, svgRef.current)}
            className="px-3.5 py-1.5 rounded-xl bg-[#151A2D] hover:bg-[#2F4BE0] text-white font-semibold flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" /> Télécharger toute la solution (PDF)
          </button>
        </div>
      </div>

      {shareToast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
          {shareToast}
        </div>
      )}

      {/* Grille principale Maquette A : Stepper latéral | Contenu | Assistant */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Stepper latéral (8 étapes) */}
        <nav
          aria-label="Étapes de résolution"
          className="lg:col-span-3 bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-3 space-y-1.5"
        >
          <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#5B647D] dark:text-[#94A3B8]">
            Parcours (8 étapes)
          </div>
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                  active
                    ? 'bg-[#2F4BE0] text-white shadow-sm'
                    : done
                      ? 'bg-[#2F4BE0]/10 text-[#2F4BE0]'
                      : 'hover:bg-[#F7F8FC] dark:hover:bg-[#151A2D] text-[#5B647D] dark:text-[#94A3B8]'
                }`}
              >
                <span>{s.label}</span>
                {done && <span>✓</span>}
              </button>
            );
          })}

          {/* Barre de progression */}
          <div className="pt-2 px-1">
            <div className="h-1.5 w-full rounded-full bg-[#E2E6F3] dark:bg-[#232D48] overflow-hidden">
              <div
                className="h-full bg-[#2F4BE0] transition-all duration-300"
                style={{ width: `${(step / STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </nav>

        {/* Contenu de l'étape + bloc Pourquoi */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-2xl p-6 space-y-5">
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">1. Énoncé et Modèle (P₀)</h2>
                <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] font-mono text-xs space-y-2">
                  <div className="font-bold text-[#2F4BE0]">
                    {input.objective.toUpperCase()} Z ={' '}
                    {input.objectiveCoeffs
                      .map((c, i) => `${c}·${result.standardForm.varNames[i]}`)
                      .join(' + ')}
                  </div>
                  {input.constraints.map((c, i) => (
                    <div key={i}>
                      C{i + 1} :{' '}
                      {c.coeffs
                        .map((v, j) => `${v}·${result.standardForm.varNames[j]}`)
                        .join(' + ')}{' '}
                      {c.op} {c.rhs}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">2. Passage à la forme standard (P₁)</h2>
                <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] space-y-2 overflow-x-auto text-xs">
                  <MathTex tex={result.standardForm.objectiveLatex} block />
                  {result.standardForm.equationsLatex.map((eq, i) => (
                    <div key={i}>
                      <MathTex tex={eq} />
                    </div>
                  ))}
                  <div className="pt-2 text-[#5B647D] font-mono">
                    {result.standardForm.varNames.join(', ')} ≥ 0
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-display text-xl font-bold">3. Base initiale (VB₀)</h2>
                  {result.standardForm.usesArtificialVars && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                      Ajout hors cours ({result.standardForm.methodUsed === 'big-m' ? 'Grand M' : 'Deux Phases'})
                    </span>
                  )}
                </div>
                <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] font-mono text-xs space-y-2">
                  <div>
                    VB₀ = {'{'}
                    {result.iterations[0]?.basicNames.join(', ')}
                    {'}'}
                  </div>
                  <div>
                    b̄₀ = B⁻¹b = [{result.iterations[0]?.bBar.map((v) => v.toDisplay(displayMode)).join(', ')}]ᵀ ≥ 0 ✓
                  </div>
                </div>
              </div>
            )}

            {step === 4 && currentIter && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5B647D]">
                    Itération {iterIdx + 1} / {result.iterations.length}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => setIterIdx((i) => Math.max(0, i - 1))}
                      disabled={iterIdx === 0}
                      className="px-2.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] text-xs disabled:opacity-40"
                    >
                      ← Préc.
                    </button>
                    <button
                      onClick={() =>
                        setIterIdx((i) => Math.min(result.iterations.length - 1, i + 1))
                      }
                      disabled={iterIdx === result.iterations.length - 1}
                      className="px-2.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] text-xs disabled:opacity-40"
                    >
                      Suiv. →
                    </button>
                  </div>
                </div>

                <SimplexIterationView
                  iteration={currentIter}
                  standardForm={result.standardForm}
                  displayMode={displayMode}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  yourTurnMode={yourTurnMode}
                  yourTurnSolved={Boolean(solvedIters[iterIdx])}
                  onYourTurnSubmit={(ok) => {
                    setSolvedIters((prev) => ({ ...prev, [iterIdx]: true }));
                    if (ok) onMasteryDelta(10);
                  }}
                  animatePivot={animatePivot}
                />
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">5. Solution optimale</h2>
                <div
                  className={`p-4 rounded-xl border text-xs space-y-2 ${
                    result.status === 'optimal'
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 text-emerald-900 dark:text-emerald-200'
                      : result.status === 'multiple'
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 text-blue-900 dark:text-blue-200'
                        : 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  <div className="font-bold text-sm uppercase">
                    Statut : {result.status}
                    {result.isDegenerate ? ' (Dégénérée)' : ''}
                  </div>
                  {(result.status === 'optimal' || result.status === 'multiple') && (
                    <div className="font-mono space-y-1">
                      <div>
                        Convention min : z = {result.optimalZMin.toDisplay(displayMode)}
                      </div>
                      <div className="font-bold text-sm">
                        Valeur optimale ({input.objective.toUpperCase()}) : Z* ={' '}
                        {result.optimalZ.toDisplay(displayMode)}
                      </div>
                    </div>
                  )}
                </div>

                {Object.keys(result.optimalValues).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
                    {Object.entries(result.optimalValues).map(([k, v]) => (
                      <div
                        key={k}
                        className="p-2.5 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] flex justify-between"
                      >
                        <span className="font-bold">{k}</span>
                        <span>{v.toDisplay(displayMode)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {result.alternativeOptima && (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 text-xs space-y-1">
                    <div className="font-bold text-amber-800 dark:text-amber-300">
                      Solutions multiples détectées (Section 3.1.2)
                    </div>
                    <p>{result.alternativeOptima.description}</p>
                  </div>
                )}
              </div>
            )}

            {step === 6 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">6. Résolution graphique 2D</h2>
                {result.graphical2D ? (
                  <GraphicalPolygon
                    ref={svgRef}
                    data={result.graphical2D}
                    currentStepIndex={iterIdx}
                    varNames={[
                      result.standardForm.varNames[0] || 'x1',
                      result.standardForm.varNames[1] || 'x2',
                    ]}
                  />
                ) : (
                  <div className="p-4 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] text-xs text-[#5B647D]">
                    La visualisation graphique 2D est disponible pour les problèmes à exactement 2 variables de décision (ce problème en possède {result.standardForm.decisionVarCount}).
                  </div>
                )}
              </div>
            )}

            {step === 7 && (
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold">
                  7. Interprétation &amp; Problème Dual
                </h2>
                <div className="space-y-2 text-xs">
                  {result.interpretation.map((line, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48]"
                    >
                      • {line}
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/60 dark:bg-amber-900/20 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 dark:text-amber-300">
                      Problème Dual (Section 3.3)
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                      Ajout hors cours
                    </span>
                  </div>
                  <div className="font-mono">
                    {result.dual.objective.toUpperCase()} w ={' '}
                    {result.dual.objectiveCoeffs
                      .map((c, i) => `${c.toDisplay(displayMode)}·${result.dual.dualVarNames[i]}`)
                      .join(' + ')}
                  </div>
                  {result.dual.dualSolution && (
                    <div className="font-mono text-[#2F4BE0] font-semibold">
                      Prix duaux :{' '}
                      {result.dual.dualSolution
                        .map((v, i) => `${result.dual.dualVarNames[i]}=${v.toDisplay(displayMode)}`)
                        .join(', ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 8 && (
              <QuizPanel result={result} onComplete={(pts) => onMasteryDelta(pts)} />
            )}

            {/* Navigation Précédent / Suivant */}
            <div className="flex justify-between pt-3 border-t border-[#E2E6F3] dark:border-[#232D48]">
              <button
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1}
                className="px-4 py-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Étape précédente
              </button>
              <button
                onClick={() => setStep((s) => Math.min(8, s + 1))}
                disabled={step === 8}
                className="px-4 py-2 rounded-xl bg-[#2F4BE0] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
              >
                Étape suivante <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bloc pédagogique "Pourquoi on fait ça ?" */}
          <div className="p-5 rounded-2xl border border-[#2F4BE0]/25 bg-[#2F4BE0]/5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-[#2F4BE0]">
                💡 Pourquoi on fait ça ?
              </span>
              <div className="inline-flex rounded-lg border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] p-0.5 text-[11px]">
                <button
                  onClick={() => setPedagogyLevel('quick')}
                  className={`px-2.5 py-0.5 rounded font-semibold ${
                    pedagogyLevel === 'quick' ? 'bg-[#2F4BE0] text-white' : ''
                  }`}
                >
                  Rapide
                </button>
                <button
                  onClick={() => setPedagogyLevel('detailed')}
                  className={`px-2.5 py-0.5 rounded font-semibold ${
                    pedagogyLevel === 'detailed' ? 'bg-[#2F4BE0] text-white' : ''
                  }`}
                >
                  Détaillé
                </button>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#151A2D] dark:text-[#E2E8F0]">
              {pedagogyLevel === 'quick' ? whyBlock.quick : whyBlock.detailed}
            </p>
          </div>
        </div>

        {/* Panneau Assistant Claude */}
        <aside className="lg:col-span-3">
          <AssistantPanel
            contextSummary={contextSummary}
            userIdentifier={userIdentifier}
            yourTurnLocked={yourTurnLocked}
          />
        </aside>
      </div>
    </div>
  );
}

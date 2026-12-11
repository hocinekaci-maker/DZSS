import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FastForward,
  FileDown,
  GraduationCap,
  Layers,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react'
import { SimplexTableauView } from '../components/SimplexTableauView'
import { StandardFormPanel } from '../components/StandardFormPanel'
import type { AppPage, SimplexResultResponse } from '../types/simplex'
import { fmtNum, getStatusBadgeClass } from '../utils/format'
import { exportAllIterationsPdf, exportIterationPdf } from '../utils/pdfExport'

interface SolverPageProps {
  solution: SimplexResultResponse | null
  loading: boolean
  isTwoVar: boolean
  onSolve: () => void
  onNavigate: (page: AppPage) => void
}

type SolverStageTab = 'standard_form' | 'iterations'

export function SolverPage({
  solution,
  loading,
  isTwoVar,
  onSolve,
  onNavigate,
}: SolverPageProps) {
  const [stageTab, setStageTab] = useState<SolverStageTab>('iterations')
  const [execMode, setExecMode] = useState<'auto' | 'step'>('step')
  const [currentIdx, setCurrentIdx] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [learningMode, setLearningMode] = useState(false)
  const [quizRevealed, setQuizRevealed] = useState(true)

  useEffect(() => {
    if (!solution) {
      setCurrentIdx(0)
      setIsPlaying(false)
      return
    }
    if (execMode === 'auto') {
      setCurrentIdx(Math.max(0, solution.iterations.length - 1))
      setIsPlaying(false)
    } else {
      setCurrentIdx(0)
      setIsPlaying(false)
    }
  }, [solution, execMode])

  useEffect(() => {
    setQuizRevealed(!learningMode)
  }, [learningMode, currentIdx])

  useEffect(() => {
    if (!isPlaying || !solution) return
    if (currentIdx >= solution.iterations.length - 1) {
      setIsPlaying(false)
      return
    }
    const timer = window.setTimeout(() => {
      setCurrentIdx((prev) => Math.min(prev + 1, solution.iterations.length - 1))
    }, 1100)
    return () => window.clearTimeout(timer)
  }, [isPlaying, currentIdx, solution])

  if (!solution) {
    return (
      <div className="hero-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <h2 style={{ margin: '0 0 10px', fontSize: 20 }}>
          Étape 2 — Résolution par l&apos;algorithme du simplexe
        </h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 540, margin: '0 auto 22px', lineHeight: 1.6 }}>
          Lancez la résolution du problème formulé pour consulter la mise sous forme standard ($P_0 \to P_1$),
          la Phase I (si nécessaire), la Phase II et chaque tableau du simplexe pas à pas.
        </p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={onSolve}>
          <Calculator size={16} />
          {loading ? 'Résolution en cours…' : 'Lancer la résolution du simplexe'}
        </button>
      </div>
    )
  }

  const totalSteps = solution.iterations.length
  const currentStep = solution.iterations[Math.min(currentIdx, totalSteps - 1)]
  const hasOptimal = solution.status === 'optimal' || solution.status === 'multiple_optimal'
  const phase1Steps = solution.iterations
    .map((it, idx) => ({ it, idx }))
    .filter((x) => x.it.phase === 1)
  const phase2Steps = solution.iterations
    .map((it, idx) => ({ it, idx }))
    .filter((x) => x.it.phase === 2)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Bandeau de résultat synthétique tout en haut */}
      <div
        className={`alert ${hasOptimal ? 'alert-success' : 'alert-warning'}`}
        style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CheckCircle2 size={22} style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {solution.status_label_fr}
              {hasOptimal && solution.optimal_objective_value !== null && (
                <span className="math-mono" style={{ marginLeft: 10 }}>
                  — Z* = {fmtNum(solution.optimal_objective_value)}
                </span>
              )}
            </div>
            {hasOptimal && solution.decision_variables && (
              <div className="math-mono" style={{ fontSize: 13, marginTop: 3 }}>
                Solution :{' '}
                {Object.entries(solution.decision_variables)
                  .map(([k, v]) => `${k} = ${fmtNum(v)}`)
                  .join('  •  ')}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isTwoVar && (
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('graphical')}>
              3. Graphique 2D <ArrowRight size={14} />
            </button>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('results')}>
            {isTwoVar ? '4.' : '3.'} Résultat &amp; Analyse <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Onglets d'organisation claire des étapes de résolution */}
      <div className="stage-tabs" role="tablist" aria-label="Étapes de résolution">
        <button
          type="button"
          role="tab"
          aria-selected={stageTab === 'standard_form'}
          className={`stage-tab ${stageTab === 'standard_form' ? 'active' : ''}`}
          onClick={() => setStageTab('standard_form')}
        >
          <Layers size={16} />
          <span>Étape 2A : Mise sous forme standard (P₀ → P₁)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={stageTab === 'iterations'}
          className={`stage-tab ${stageTab === 'iterations' ? 'active' : ''}`}
          onClick={() => setStageTab('iterations')}
        >
          <Calculator size={16} />
          <span>
            Étape 2B : Tableaux du Simplexe ({totalSteps} étape{totalSteps > 1 ? 's' : ''})
          </span>
        </button>
      </div>

      {stageTab === 'standard_form' && (
        <StandardFormPanel standardForm={solution.standard_form} />
      )}

      {stageTab === 'iterations' && (
        <>
          <div className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 className="card-title">
                  Déroulement algorithmique
                  <span className={getStatusBadgeClass(solution.status)}>{solution.status_label_fr}</span>
                </h2>
                <p className="card-subtitle">
                  {solution.phase1_iterations} pivot(s) en Phase I • {solution.phase2_iterations} pivot(s) en Phase II •{' '}
                  {solution.degeneracy_detected ? 'Dégénérescence détectée' : 'Aucune dégénérescence'}
                  {solution.bland_rule_activated ? ' • Règle de Bland activée' : ''}
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${learningMode ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setIsPlaying(false)
                    setLearningMode((v) => !v)
                  }}
                >
                  <GraduationCap size={14} /> Mode apprentissage {learningMode ? '(actif)' : ''}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${execMode === 'auto' ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setExecMode('auto')
                    setCurrentIdx(Math.max(0, totalSteps - 1))
                    setIsPlaying(false)
                  }}
                >
                  <FastForward size={14} /> Tableau final
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${execMode === 'step' ? 'btn-primary' : ''}`}
                  onClick={() => {
                    setExecMode('step')
                    setIsPlaying(false)
                  }}
                >
                  <StepForward size={14} /> Pas à pas
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'fr')}
                  title="Télécharger toutes les itérations en PDF (Français)"
                >
                  <FileDown size={14} /> Tout PDF (FR)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'en')}
                  title="Download all iterations as PDF (English)"
                >
                  <FileDown size={14} /> All PDF (EN)
                </button>
              </div>
            </div>

            {/* Chronologie structurée par Phase I et Phase II */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 10,
                backgroundColor: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-color)',
                marginBottom: 14,
              }}
            >
              {phase1Steps.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-warning" style={{ minWidth: 130, justifyContent: 'center' }}>
                    Phase I (Base)
                  </span>
                  {phase1Steps.map(({ it, idx }) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setCurrentIdx(idx)
                      }}
                      className={`iter-pill p1 ${idx === currentIdx ? 'active' : ''}`}
                      title={`Phase 1 — Itération ${it.phase_iteration}`}
                    >
                      P1.{it.phase_iteration}
                    </button>
                  ))}
                </div>
              )}

              {phase2Steps.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-info" style={{ minWidth: 130, justifyContent: 'center' }}>
                    Phase II (Optimum)
                  </span>
                  {phase2Steps.map(({ it, idx }) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false)
                        setCurrentIdx(idx)
                      }}
                      className={`iter-pill p2 ${idx === currentIdx ? 'active' : ''}`}
                      title={`Phase 2 — Itération ${it.phase_iteration}`}
                    >
                      P2.{it.phase_iteration}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Légende visuelle + Contrôles de lecture */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={currentIdx <= 0}
                  onClick={() => {
                    setIsPlaying(false)
                    setCurrentIdx(0)
                  }}
                >
                  <RotateCcw size={14} /> Début
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={currentIdx <= 0}
                  onClick={() => {
                    setIsPlaying(false)
                    setCurrentIdx((i) => Math.max(0, i - 1))
                  }}
                >
                  <ChevronLeft size={14} /> Précédente
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={currentIdx >= totalSteps - 1 || learningMode}
                  onClick={() => setIsPlaying((p) => !p)}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'Pause' : 'Auto-lecture'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={currentIdx >= totalSteps - 1}
                  onClick={() => {
                    setIsPlaying(false)
                    setCurrentIdx((i) => Math.min(totalSteps - 1, i + 1))
                  }}
                >
                  Itération suivante <ChevronRight size={14} />
                </button>
              </div>

              <div className="legend-row">
                <span className="math-mono" style={{ fontWeight: 700 }}>
                  Étape {currentIdx + 1}/{totalSteps}
                </span>
                <span className="legend-chip">
                  <span className="legend-swatch" style={{ backgroundColor: 'var(--pivot-col-bg)' }} />
                  Colonne entrante
                </span>
                <span className="legend-chip">
                  <span className="legend-swatch" style={{ backgroundColor: 'var(--pivot-row-bg)' }} />
                  Ligne sortante
                </span>
                <span className="legend-chip">
                  <span
                    className="legend-swatch"
                    style={{
                      backgroundColor: 'var(--pivot-cell-bg)',
                      borderColor: 'var(--pivot-cell-border)',
                    }}
                  />
                  Pivot
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'fr')}
                  title="Télécharger toutes les itérations en PDF (Français)"
                >
                  <FileDown size={14} /> Tout PDF (FR)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'en')}
                  title="Download all iterations as PDF (English)"
                >
                  <FileDown size={14} /> All PDF (EN)
                </button>
              </div>
            </div>
          </div>

          {solution.phase_transition.phase1_executed && (
            <div
              className={`alert ${
                solution.phase_transition.feasible ? 'alert-info' : 'alert-danger'
              }`}
            >
              <div>
                <strong>Transition Phase I → Phase II :</strong> {solution.phase_transition.summary}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'fr')}
                  title="Télécharger toutes les itérations en PDF (Français)"
                >
                  <FileDown size={14} /> Tout PDF (FR)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportAllIterationsPdf(solution, 'en')}
                  title="Download all iterations as PDF (English)"
                >
                  <FileDown size={14} /> All PDF (EN)
                </button>
              </div>
            </div>
          )}

          {currentStep && (
            <div className="step-card">
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportIterationPdf(currentStep, 'fr')}
                >
                  <FileDown size={14} /> PDF Étape (FR)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => exportIterationPdf(currentStep, 'en')}
                >
                  <FileDown size={14} /> Step PDF (EN)
                </button>
              </div>
              <SimplexTableauView
                step={currentStep}
                learningMode={learningMode}
                quizRevealed={quizRevealed}
                onRevealQuiz={() => setQuizRevealed(true)}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

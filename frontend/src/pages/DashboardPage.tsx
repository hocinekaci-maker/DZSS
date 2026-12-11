import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Compass,
  FilePlus2,
  FolderKanban,
  PlayCircle,
  TrendingUp,
} from 'lucide-react'
import type {
  AppPage,
  ExampleProblem,
  LPProblemInput,
  SimplexResultResponse,
} from '../types/simplex'
import { fmtLinearExpr, fmtNum, getStatusBadgeClass } from '../utils/format'

interface DashboardPageProps {
  problem: LPProblemInput
  solution: SimplexResultResponse | null
  examples: ExampleProblem[]
  backendHealthy: boolean | null
  onNavigate: (page: AppPage) => void
  onSolveNow: () => void
  onSelectExample: (ex: ExampleProblem) => void
}

export function DashboardPage({
  problem,
  solution,
  examples,
  backendHealthy,
  onNavigate,
  onSolveNow,
  onSelectExample,
}: DashboardPageProps) {
  const nVars = problem.objective_coefficients.length
  const varNames = problem.variable_names ?? problem.objective_coefficients.map((_, i) => `x${i + 1}`)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div
        className="hero-card"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}
      >
        <div style={{ maxWidth: 740 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
            <span className="badge badge-info">SimplexLab — Plateforme pédagogique</span>
            <span className={backendHealthy ? 'badge badge-success' : 'badge badge-danger'}>
              {backendHealthy === null
                ? 'Vérification API…'
                : backendHealthy
                  ? 'Moteur FastAPI connecté'
                  : 'API hors ligne'}
            </span>
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 8px' }}>
            Comprendre, Visualiser et Maîtriser la Méthode du Simplexe
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65 }}>
            Formulez un problème linéaire (jusqu&apos;à 1000 variables), suivez sa mise sous forme
            standard ($P_0 \to P_1$), inspectez chaque pivot en Phase I et Phase II, et explorez la
            région réalisable en 2D.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('formulation')}>
            <FilePlus2 size={16} />
            1. Saisir un problème
          </button>
          <button type="button" className="btn" onClick={onSolveNow}>
            <Calculator size={16} />
            Résoudre le problème actif
          </button>
        </div>
      </div>

      {/* Feuille de route en 4 étapes */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Compass size={18} color="var(--accent-primary)" /> Organisation des étapes de résolution
          </h2>
        </div>
        <div className="grid-4">
          <div className="step-card" style={{ padding: '14px 16px' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6, color: 'var(--accent-primary)' }}>
              1. Formulation (P₀)
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Définissez le sens (max/min), les variables (≥ 0 ou libres) et les contraintes (≤, ≥, =).
            </div>
          </div>
          <div className="step-card" style={{ padding: '14px 16px', borderLeftColor: '#0ea5e9' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6, color: '#0284c7' }}>
              2. Forme standard (P₁)
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Normalisation bᵢ &lt; 0, variables de manque (+s), d&apos;excès (-e) et artificielles (+a).
            </div>
          </div>
          <div className="step-card" style={{ padding: '14px 16px', borderLeftColor: '#d97706' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6, color: 'var(--warning)' }}>
              3. Simplexe (Phase I &amp; II)
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Tableaux détaillés, pivots de Gauss-Jordan, mode apprentissage et boutons « Pourquoi ? ».
            </div>
          </div>
          <div className="step-card" style={{ padding: '14px 16px', borderLeftColor: 'var(--success)' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6, color: 'var(--success)' }}>
              4. Graphique 2D &amp; Analyse
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Polygone réalisable exact, droite objectif mobile, marges et contraintes actives.
            </div>
          </div>
        </div>
      </div>

      {/* Essayer immédiatement un exemple en 1 clic */}
      {examples.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <PlayCircle size={17} color="var(--success)" /> Démarrer en 1 clic avec un exemple vérifié
              </h3>
              <p className="card-subtitle">
                Chargez un problème académique du cours pour explorer immédiatement toutes les étapes.
              </p>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('examples')}>
              Tous les exemples ({examples.length}) <ArrowRight size={14} />
            </button>
          </div>
          <div className="grid-3">
            {examples.slice(0, 3).map((ex) => (
              <div
                key={ex.id}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                  backgroundColor: 'var(--bg-surface-muted)',
                }}
              >
                <div>
                  <span className="badge badge-info" style={{ marginBottom: 8 }}>{ex.category}</span>
                  <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>{ex.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {ex.expected_summary}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => onSelectExample(ex)}
                >
                  Tester cet exemple <ArrowRight size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-4">
        <div className="card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Problème actif</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>
            {problem.optimization_type === 'max' ? 'Maximisation' : 'Minimisation'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {nVars} variable(s), {problem.constraints.length} contrainte(s)
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Méthode graphique 2D</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>
            {nVars === 2 ? 'Disponible' : 'Hors 2D (>2 vars)'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {nVars === 2 ? 'Polygone exact & curseur iso-z' : 'Solveur numérique actif'}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Dernière résolution</div>
          <div style={{ marginTop: 8 }}>
            {solution ? (
              <span className={getStatusBadgeClass(solution.status)}>{solution.status_label_fr}</span>
            ) : (
              <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>Non encore résolu</span>
            )}
          </div>
          {solution && (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>
              {solution.total_iterations} itération(s) • {fmtNum(solution.execution_time_ms, 2)} ms
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Valeur optimale z*</div>
          <div className="math-mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 6, color: 'var(--accent-primary)' }}>
            {solution && solution.optimal_objective_value !== null
              ? fmtNum(solution.optimal_objective_value)
              : '—'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            Sens initial ({problem.optimization_type})
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Aperçu du modèle actif (P₀)</h3>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('formulation')}>
              Modifier <ArrowRight size={14} />
            </button>
          </div>
          <div className="math-block">
            <div style={{ fontWeight: 700, marginBottom: 6 }}>
              {problem.optimization_type === 'max' ? 'max' : 'min'} z ={' '}
              {fmtLinearExpr(problem.objective_coefficients, varNames)}
            </div>
            {problem.constraints.map((c, idx) => (
              <div key={idx}>
                {fmtLinearExpr(c.coefficients, varNames)} {c.operator} {fmtNum(c.rhs)}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Accès rapide aux modules</h3>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('examples')}>
              <FolderKanban size={16} /> Bibliothèque d&apos;exemples
            </button>
            <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('solver')}>
              <Calculator size={16} /> Tableaux &amp; itérations
            </button>
            <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('graphical')}>
              <TrendingUp size={16} /> Graphique 2D interactif
            </button>
            <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('results')}>
              <BarChart3 size={16} /> Résultats &amp; Analyse
            </button>
            <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('documentation')}>
              <BookOpen size={16} /> Rappel méthodologique
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

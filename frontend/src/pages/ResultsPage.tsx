import { useState } from 'react'
import { AlertCircle, BookmarkCheck, CheckCircle2, Clock, FileDown, Layers, Sparkles, UserPlus } from 'lucide-react'
import { SimplexTableauView } from '../components/SimplexTableauView'
import type { LPProblemInput, SimplexResultResponse, UserProfile } from '../types/simplex'
import { fmtLinearExpr, fmtNum, getStatusBadgeClass } from '../utils/format'
import { exportResultsPdf } from '../utils/pdfExport'

interface ResultsPageProps {
  problem: LPProblemInput
  solution: SimplexResultResponse | null
  loading: boolean
  user: UserProfile | null
  onOpenAuth: () => void
  onSolve: () => void
}

export function ResultsPage({ problem, solution, loading, user, onOpenAuth, onSolve }: ResultsPageProps) {
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const handleSaveToAccount = () => {
    if (!user || !solution) return
    const key = `dzss_saved_works_${user.email}`
    const existing = JSON.parse(window.localStorage.getItem(key) || '[]') as unknown[]
    const entry = {
      id: Date.now(),
      date: new Date().toLocaleString('fr-FR'),
      status: solution.status_label_fr,
      z: solution.optimal_objective_value,
      nVars: problem.objective_coefficients.length,
      nCons: problem.constraints.length,
    }
    window.localStorage.setItem(key, JSON.stringify([entry, ...existing].slice(0, 20)))
    setSavedNotice(`Travail enregistré dans votre compte (${user.email}).`)
  }
  if (!solution) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '44px 24px' }}>
        <h2 style={{ margin: '0 0 8px' }}>Résultats et analyse mathématique</h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '0 auto 20px' }}>
          Résolvez un problème pour consulter la synthèse complète, l&apos;analyse des contraintes
          actives, les variables d&apos;écart et le tableau final.
        </p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={onSolve}>
          {loading ? 'Résolution…' : 'Résoudre maintenant'}
        </button>
      </div>
    )
  }

  const varNames = problem.variable_names ?? problem.objective_coefficients.map((_, i) => `x${i + 1}`)
  const hasOptimal = solution.status === 'optimal' || solution.status === 'multiple_optimal'
  const lastStep = solution.iterations[solution.iterations.length - 1]

  // Analyse des contraintes actives à partir de la solution numérique réelle
  const constraintAnalysis =
    hasOptimal && solution.decision_variables
      ? problem.constraints.map((c, idx) => {
          const lhs = c.coefficients.reduce(
            (acc, coef, j) => acc + coef * (solution.decision_variables?.[varNames[j]] ?? 0),
            0,
          )
          const diff = c.rhs - lhs
          const isActive = Math.abs(diff) <= Math.max(1e-6, solution.epsilon_used * 100)
          return {
            index: idx + 1,
            name: c.name ?? `C${idx + 1}`,
            expr: `${fmtLinearExpr(c.coefficients, varNames)} ${c.operator} ${fmtNum(c.rhs)}`,
            lhs,
            rhs: c.rhs,
            margin: Math.abs(diff),
            isActive,
          }
        })
      : []

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              Tableau de bord des résultats
              <span className={getStatusBadgeClass(solution.status)}>{solution.status_label_fr}</span>
            </h2>
            <p className="card-subtitle">{solution.status_explanation_fr}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => exportResultsPdf(problem, solution, 'fr')}
            >
              <FileDown size={14} /> Rapport PDF (FR)
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => exportResultsPdf(problem, solution, 'en')}
            >
              <FileDown size={14} /> Report PDF (EN)
            </button>
            <div className="badge badge-info">
              <Clock size={13} /> {fmtNum(solution.execution_time_ms, 2)} ms
            </div>
            {user ? (
              <button type="button" className="btn btn-sm btn-primary" onClick={handleSaveToAccount}>
                <BookmarkCheck size={14} /> Enregistrer dans mon compte
              </button>
            ) : (
              <button type="button" className="btn btn-sm btn-primary" onClick={onOpenAuth}>
                <UserPlus size={14} /> Créer un compte / Enregistrer
              </button>
            )}
          </div>
        </div>

        {savedNotice && (
          <div className="alert alert-success" style={{ marginBottom: 12 }}>
            <div>{savedNotice}</div>
          </div>
        )}

        {!hasOptimal && (
          <div className="alert alert-warning">
            <AlertCircle size={18} />
            <div>
              <strong>Aucune valeur optimale finie :</strong> Conformément à la rigueur mathématique,
              aucune solution optimale fictive n&apos;est affichée lorsque le problème est{' '}
              {solution.status === 'infeasible'
                ? 'irréalisable'
                : solution.status === 'unbounded'
                  ? 'non borné'
                  : 'interrompu'}
              .
            </div>
          </div>
        )}

        <div className="hero-card" style={{ marginTop: 14, padding: '20px 24px' }}>
          <p className="maquette-kicker">
            Valeur optimale · {solution.total_iterations} itération{solution.total_iterations > 1 ? 's' : ''}
          </p>
          <div className="z-optimal-value">
            {solution.optimal_objective_value !== null
              ? `Z* = ${fmtNum(solution.optimal_objective_value)}`
              : 'Z* non définie'}
          </div>
          <div className="grid-3" style={{ marginTop: 18 }}>
            <div className="card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Itérations totales</div>
              <div className="math-mono" style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                {solution.total_iterations}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                P1 : {solution.phase1_iterations} • P2 : {solution.phase2_iterations}
              </div>
            </div>
            <div className="card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Base finale</div>
              <div className="math-mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>
                {solution.final_basis ? `{${solution.final_basis.join(', ')}}` : '—'}
              </div>
            </div>
            <div className="card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Tolérance ε</div>
              <div className="math-mono" style={{ fontSize: 16, fontWeight: 600, marginTop: 6 }}>
                {solution.epsilon_used}
              </div>
            </div>
          </div>
        </div>
      </div>

      {hasOptimal && solution.decision_variables && (
        <>
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <CheckCircle2 size={17} color="var(--success)" /> Variables de décision optimales
                </h3>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th>Valeur optimale</th>
                      <th>Statut en base</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(solution.decision_variables).map(([name, val]) => (
                      <tr key={name}>
                        <td className="math-mono" style={{ fontWeight: 700 }}>{name}</td>
                        <td className="math-mono" style={{ fontWeight: 600 }}>{fmtNum(val)}</td>
                        <td>
                          {solution.final_basis?.includes(name) ? (
                            <span className="badge badge-success">En base</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>Hors base</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <Layers size={17} /> Variables d&apos;écart (manque &amp; excès)
                </h3>
              </div>
              {solution.slack_and_surplus_values &&
              Object.keys(solution.slack_and_surplus_values).length > 0 ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Variable d&apos;écart</th>
                        <th>Valeur</th>
                        <th>Interprétation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(solution.slack_and_surplus_values).map(([name, val]) => (
                        <tr key={name}>
                          <td className="math-mono" style={{ fontWeight: 600 }}>{name}</td>
                          <td className="math-mono">{fmtNum(val)}</td>
                          <td style={{ fontSize: 12.5 }}>
                            {Math.abs(val) <= 1e-6
                              ? 'Contrainte saturée (ressource épuisée / borne atteinte)'
                              : name.startsWith('s')
                                ? `Ressource non utilisée : ${fmtNum(val)}`
                                : `Excédent au-delà du minimum : ${fmtNum(val)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>
                  Aucune variable d&apos;écart (uniquement des contraintes d&apos;égalité).
                </p>
              )}
            </div>
          </div>

          {/* Section 10.E : Interprétation mathématique structurée */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">
                <Sparkles size={17} color="var(--accent-primary)" /> Interprétation mathématique du point optimal
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5, lineHeight: 1.65 }}>
              <div>
                <strong>1. Point optimal et valeur de l&apos;objectif :</strong> La fonction objectif atteint{' '}
                <span className="math-mono">Z* = {fmtNum(solution.optimal_objective_value)}</span> au point{' '}
                <span className="math-mono">
                  (
                  {Object.entries(solution.decision_variables)
                    .map(([k, v]) => `${k} = ${fmtNum(v)}`)
                    .join(', ')}
                  )
                </span>
                .
              </div>
              <div>
                <strong>2. Analyse des contraintes actives et marges :</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                  {constraintAnalysis.map((ca) => (
                    <li key={ca.index}>
                      <span className="math-mono">{ca.name} ({ca.expr})</span> : valeur calculée ={' '}
                      <span className="math-mono">{fmtNum(ca.lhs)}</span> —{' '}
                      {ca.isActive ? (
                        <strong style={{ color: 'var(--success)' }}>Contrainte active (saturée)</strong>
                      ) : (
                        <span>
                          Contrainte non saturée (écart = <span className="math-mono">{fmtNum(ca.margin)}</span>)
                        </span>
                      )}
                      .
                    </li>
                  ))}
                </ul>
              </div>
              {solution.status === 'multiple_optimal' && solution.alternative_solutions.length > 1 && (
                <div>
                  <strong>3. Solutions optimales multiples :</strong> Plusieurs sommets extrêmes
                  atteignent la même valeur optimale{' '}
                  <span className="math-mono">Z* = {fmtNum(solution.optimal_objective_value)}</span> :
                  <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                    {solution.alternative_solutions.map((alt, i) => (
                      <li key={i} className="math-mono">
                        Sommet {i + 1} : (
                        {Object.entries(alt.decision_variables)
                          .map(([k, v]) => `${k}=${fmtNum(v)}`)
                          .join(', ')}
                        ) — Base {`{${alt.basis.join(', ')}}`}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {lastStep && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Tableau final du simplexe</h3>
          </div>
          <SimplexTableauView step={lastStep} />
        </div>
      )}
    </div>
  )
}

import { AlertTriangle, CheckCircle2, GitCompare } from 'lucide-react'
import { PlotlyGraph } from '../components/PlotlyGraph'
import type { GraphicalResponse, SimplexResultResponse } from '../types/simplex'
import { fmtNum, getStatusBadgeClass } from '../utils/format'

interface GraphicalPageProps {
  graphical: GraphicalResponse | null
  solution: SimplexResultResponse | null
  loading: boolean
  theme: 'light' | 'dark'
  onComputeGraphical: () => void
}

export function GraphicalPage({
  graphical,
  solution,
  loading,
  theme,
  onComputeGraphical,
}: GraphicalPageProps) {
  if (!graphical) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '44px 24px' }}>
        <h2 style={{ margin: '0 0 8px' }}>Analyse graphique 2D</h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 520, margin: '0 auto 20px' }}>
          Calculez la région réalisable exacte, les droites de contraintes, les sommets extrêmes et
          les lignes de niveau de la fonction objectif.
        </p>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={onComputeGraphical}>
          {loading ? 'Calcul en cours…' : 'Générer le graphique'}
        </button>
      </div>
    )
  }

  if (!graphical.available) {
    return (
      <div className="card">
        <div className="alert alert-warning">
          <AlertTriangle size={20} />
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              Méthode graphique 2D indisponible
            </div>
            <div>{graphical.unavailable_reason}</div>
          </div>
        </div>
      </div>
    )
  }

  const v1 = graphical.variable_names[0] ?? 'x1'
  const v2 = graphical.variable_names[1] ?? 'x2'

  const simplexOptVal = solution?.optimal_objective_value ?? null
  const graphOptVal = graphical.optimal_objective_value
  const isConsistent =
    solution &&
    solution.status === graphical.status &&
    ((simplexOptVal === null && graphOptVal === null) ||
      (simplexOptVal !== null &&
        graphOptVal !== null &&
        Math.abs(simplexOptVal - graphOptVal) <= 1e-4))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              Résolution graphique 2D
              <span className={getStatusBadgeClass(graphical.status)}>{graphical.status_label_fr}</span>
            </h2>
            <p className="card-subtitle">{graphical.explanation_fr}</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <span className="badge badge-info">
              {graphical.is_feasible
                ? graphical.is_bounded
                  ? 'Domaine borné'
                  : 'Domaine non borné'
                : 'Domaine vide'}
            </span>
          </div>
        </div>
      </div>

      <PlotlyGraph data={graphical} theme={theme} />

      {/* Comparaison Méthode Graphique vs Méthode du Simplexe (Section 10.D) */}
      {solution && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <GitCompare size={18} /> Comparaison : Méthode Graphique vs Méthode du Simplexe
            </h3>
            {isConsistent && (
              <span className="badge badge-success">
                <CheckCircle2 size={13} /> Cohérence mathématique vérifiée
              </span>
            )}
          </div>

          <div className="grid-2">
            <div className="math-block">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Approche Graphique (Géométrique)</div>
              <div>Statut : {graphical.status_label_fr}</div>
              <div>Sommets extrêmes identifiés : {graphical.extreme_vertices.length}</div>
              <div>
                Optimum graphique z* :{' '}
                <strong>{graphOptVal !== null ? fmtNum(graphOptVal) : 'Aucun (infaisable / non borné)'}</strong>
              </div>
              {graphical.optimal_vertices.length > 0 && (
                <div>
                  Point(s) optimal(aux) :{' '}
                  {graphical.optimal_vertices
                    .map((p) => `(${fmtNum(p.x1)}, ${fmtNum(p.x2)})`)
                    .join(' ; ')}
                </div>
              )}
            </div>

            <div className="math-block">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Approche Simplexe (Algébrique)</div>
              <div>Statut : {solution.status_label_fr}</div>
              <div>
                Base finale :{' '}
                {solution.final_basis ? `{${solution.final_basis.join(', ')}}` : 'Aucune'}
              </div>
              <div>
                Optimum simplexe z* :{' '}
                <strong>
                  {simplexOptVal !== null ? fmtNum(simplexOptVal) : 'Aucun (infaisable / non borné)'}
                </strong>
              </div>
              {solution.decision_variables && (
                <div>
                  Variables : {v1} = {fmtNum(solution.decision_variables[v1])}, {v2} ={' '}
                  {fmtNum(solution.decision_variables[v2])}
                </div>
              )}
            </div>
          </div>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '12px 0 0', lineHeight: 1.6 }}>
            <strong>Lien théorique :</strong> Chaque sommet extrême du polygone réalisable correspond
            à une <em>Solution de Base Réalisable (SBR)</em> du simplexe (où n − m = 2 variables hors base
            sont nulles). L&apos;algorithme du simplexe se déplace le long des arêtes du polytope, de sommet
            en sommet, jusqu&apos;à atteindre le sommet optimal identifié géométriquement.
          </p>
        </div>
      )}

      {/* Tableau des sommets extrêmes */}
      {graphical.extreme_vertices.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Sommets extrêmes de la région réalisable</h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sommet</th>
                  <th className="math-mono">{v1}</th>
                  <th className="math-mono">{v2}</th>
                  <th className="math-mono">Valeur de Z</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {graphical.extreme_vertices.map((pt, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{pt.label ?? `S${idx + 1}`}</td>
                    <td className="math-mono">{fmtNum(pt.x1)}</td>
                    <td className="math-mono">{fmtNum(pt.x2)}</td>
                    <td className="math-mono" style={{ fontWeight: 600 }}>
                      {fmtNum(pt.objective_value)}
                    </td>
                    <td>
                      {pt.is_optimal ? (
                        <span className="badge badge-success">Optimal</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>Réalisable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

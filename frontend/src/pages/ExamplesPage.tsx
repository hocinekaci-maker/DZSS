import { ArrowRight, FolderKanban } from 'lucide-react'
import type { ExampleProblem } from '../types/simplex'
import { fmtLinearExpr, fmtNum, getStatusBadgeClass } from '../utils/format'

interface ExamplesPageProps {
  examples: ExampleProblem[]
  onSelectExample: (ex: ExampleProblem) => void
}

export function ExamplesPage({ examples, onSelectExample }: ExamplesPageProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <FolderKanban size={18} /> Bibliothèque d&apos;exemples prédéfinis et vérifiés
            </h2>
            <p className="card-subtitle">
              Chargez instantanément un cas d&apos;étude académique pour tester la forme standard,
              le simplexe en deux phases et la visualisation graphique 2D.
            </p>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {examples.map((ex) => {
          const names =
            ex.problem.variable_names ??
            ex.problem.objective_coefficients.map((_, i) => `x${i + 1}`)
          return (
            <div
              key={ex.id}
              className="card"
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span className="badge badge-info">{ex.category}</span>
                  <span className={getStatusBadgeClass(ex.expected_status)}>{ex.expected_summary}</span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>{ex.title}</h3>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {ex.description}
                </p>

                <div className="math-block" style={{ fontSize: 12.5 }}>
                  <div style={{ fontWeight: 700 }}>
                    {ex.problem.optimization_type === 'max' ? 'max' : 'min'} Z ={' '}
                    {fmtLinearExpr(ex.problem.objective_coefficients, names)}
                  </div>
                  {ex.problem.constraints.map((c, idx) => (
                    <div key={idx}>
                      {fmtLinearExpr(c.coefficients, names)} {c.operator} {fmtNum(c.rhs)}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onSelectExample(ex)}
              >
                Charger et résoudre cet exemple <ArrowRight size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

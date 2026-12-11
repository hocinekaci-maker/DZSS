import { ArrowRight, CheckCircle2, FileDown, Layers } from 'lucide-react'
import type { StandardFormResponse } from '../types/simplex'
import { fmtNum } from '../utils/format'
import { exportStandardFormPdf } from '../utils/pdfExport'

interface StandardFormPanelProps {
  standardForm: StandardFormResponse
}

export function StandardFormPanel({ standardForm }: StandardFormPanelProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ padding: '12px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>
          Exporter l&apos;étape 1 (Forme standard P₀ → P₁) en PDF :
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => exportStandardFormPdf(standardForm, 'fr')}>
            <FileDown size={14} /> PDF (FR)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => exportStandardFormPdf(standardForm, 'en')}>
            <FileDown size={14} /> PDF (EN)
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">1. Formulation initiale (P₀)</h3>
          </div>
          <div className="math-block">
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
              {standardForm.original_objective_expression}
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12, marginBottom: 4 }}>
              Sous les contraintes :
            </div>
            {standardForm.original_constraints_expressions.map((expr, i) => (
              <div key={i}>{expr}</div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">2. Transformation de l&apos;objectif</h3>
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.6, margin: '0 0 10px' }}>
            {standardForm.objective_transformation_note}
          </p>
          <div className="math-block">
            <div>{standardForm.standard_objective_expression}</div>
            {standardForm.requires_phase_one && standardForm.phase1_objective_expression && (
              <div style={{ marginTop: 8, color: 'var(--warning)' }}>
                Phase I (auxiliaire) : {standardForm.phase1_objective_expression}
              </div>
            )}
          </div>
        </div>
      </div>

      {standardForm.normalization_steps.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              3. Normalisation des seconds membres négatifs (bᵢ &lt; 0)
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {standardForm.normalization_steps.map((step) => (
              <div key={step.constraint_index} className="alert alert-info">
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    Contrainte {step.constraint_index}
                  </div>
                  <div className="math-mono" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span>{step.original_expression}</span>
                    <ArrowRight size={15} />
                    <strong>{step.normalized_expression}</strong>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {step.reason}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {standardForm.unrestricted_substitutions.some((u) => u.restriction === 'unrestricted') && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Variables non nécessairement positives (nnp)</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {standardForm.unrestricted_substitutions.map((u) => (
              <div key={u.original_name} className="math-mono">
                • <strong>{u.original_name}</strong> : {u.expression}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Layers size={17} /> Variables introduites (écart et artificielles)
          </h3>
          <span className={standardForm.requires_phase_one ? 'badge badge-warning' : 'badge badge-success'}>
            {standardForm.requires_phase_one
              ? 'Méthode en deux phases requise'
              : 'Base initiale réalisable triviale'}
          </span>
        </div>

        <div className="grid-3">
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
              Variables de manque (+s)
            </div>
            {standardForm.slack_variables.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucune</div>
            ) : (
              standardForm.slack_variables.map((v) => (
                <div key={v.name} style={{ fontSize: 12.5, marginBottom: 6 }}>
                  <span className="math-mono" style={{ fontWeight: 600 }}>{v.name}</span> — {v.description}
                </div>
              ))
            )}
          </div>

          <div>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
              Variables d&apos;excès (-e)
            </div>
            {standardForm.surplus_variables.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucune</div>
            ) : (
              standardForm.surplus_variables.map((v) => (
                <div key={v.name} style={{ fontSize: 12.5, marginBottom: 6 }}>
                  <span className="math-mono" style={{ fontWeight: 600 }}>{v.name}</span> — {v.description}
                </div>
              ))
            )}
          </div>

          <div>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
              Variables artificielles (+a)
            </div>
            {standardForm.artificial_variables.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Aucune</div>
            ) : (
              standardForm.artificial_variables.map((v) => (
                <div key={v.name} style={{ fontSize: 12.5, marginBottom: 6 }}>
                  <span className="math-mono" style={{ fontWeight: 600 }}>{v.name}</span> — {v.description}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <CheckCircle2 size={17} color="var(--success)" /> Forme standard finale (P₁) : min cᵀx, Ax = b, x ≥ 0
          </h3>
          <span className="badge badge-info">
            Base initiale : {`{${standardForm.initial_basis_names.join(', ')}}`}
          </span>
        </div>

        <div className="math-block" style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            {standardForm.standard_objective_expression}
          </div>
          {standardForm.standard_constraints_expressions.map((expr, i) => (
            <div key={i}>{expr}</div>
          ))}
          <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}>
            {standardForm.non_negativity_expression}
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table tableau-table">
            <thead>
              <tr>
                <th>Matrice A</th>
                {standardForm.standard_variable_names.map((v) => (
                  <th key={v}>{v}</th>
                ))}
                <th>b</th>
              </tr>
            </thead>
            <tbody>
              {standardForm.matrix_A.map((row, rIdx) => (
                <tr key={rIdx}>
                  <td style={{ fontWeight: 600 }}>Ligne {rIdx + 1}</td>
                  {row.map((val, cIdx) => (
                    <td key={cIdx} className="num">
                      {fmtNum(val)}
                    </td>
                  ))}
                  <td className="num" style={{ fontWeight: 600 }}>
                    {fmtNum(standardForm.vector_b[rIdx])}
                  </td>
                </tr>
              ))}
              <tr className="obj-row">
                <td>cᵀ (min)</td>
                {standardForm.vector_c.map((val, cIdx) => (
                  <td key={cIdx} className="num">
                    {fmtNum(val)}
                  </td>
                ))}
                <td className="num">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

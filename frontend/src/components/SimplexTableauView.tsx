import { useEffect, useState } from 'react'
import { CheckCircle2, HelpCircle, Lightbulb, XCircle } from 'lucide-react'
import type { IterationStep } from '../types/simplex'
import { fmtNum } from '../utils/format'

interface SimplexTableauViewProps {
  step: IterationStep
  learningMode?: boolean
  quizRevealed?: boolean
  onRevealQuiz?: () => void
}

type WhyTopic = 'reduced_costs' | 'entering' | 'ratio_test' | 'pivot'

export function SimplexTableauView({
  step,
  learningMode = false,
  quizRevealed = true,
  onRevealQuiz,
}: SimplexTableauViewProps) {
  const [activeWhy, setActiveWhy] = useState<WhyTopic | null>(null)
  const [guessEntering, setGuessEntering] = useState('')
  const [guessLeaving, setGuessLeaving] = useState('')
  const [guessPivot, setGuessPivot] = useState('')
  const [quizChecked, setQuizChecked] = useState(false)

  useEffect(() => {
    setGuessEntering('')
    setGuessLeaving('')
    setGuessPivot('')
    setQuizChecked(false)
    setActiveWhy(null)
  }, [step.iteration, step.phase, step.phase_iteration])

  const m = step.basic_variables.length
  const n = step.variable_names.length
  const hasPivot = step.entering_variable !== null && step.leaving_variable !== null
  const hideHighlights = learningMode && hasPivot && !quizRevealed

  const enteringCol = hideHighlights ? null : step.entering_col_index
  const leavingRow = hideHighlights ? null : step.leaving_row_index

  const checkQuiz = () => {
    setQuizChecked(true)
    onRevealQuiz?.()
  }

  const isEnteringCorrect = guessEntering === step.entering_variable
  const isLeavingCorrect = guessLeaving === step.leaving_variable
  const parsedPivot = Number(guessPivot.replace(',', '.'))
  const isPivotCorrect =
    step.pivot_element !== null &&
    guessPivot.trim() !== '' &&
    Number.isFinite(parsedPivot) &&
    Math.abs(parsedPivot - step.pivot_element) <= 1e-3

  const renderWhyContent = (topic: WhyTopic) => {
    if (topic === 'reduced_costs') {
      const rcItems = step.non_basic_variables
        .map((v) => `${v}: ${fmtNum(step.reduced_costs[v])}`)
        .join(' ; ')
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
          <div>
            <strong>1. Définition :</strong> Les coûts réduits mesurent la variation de Z pour une
            augmentation unitaire d&apos;une variable hors base.
          </div>
          <div>
            <strong>2. Formule :</strong>{' '}
            <span className="math-mono">c̄ₑᵀ = cₑᵀ - c_bᵀ B⁻¹ E</span>
          </div>
          <div>
            <strong>3. Calcul à cette itération :</strong>{' '}
            <span className="math-mono">{rcItems}</span>
          </div>
          <div>
            <strong>4. Interprétation :</strong> En minimisation, tout <span className="math-mono">c̄ⱼ &lt; 0</span>{' '}
            indique qu&apos;augmenter <span className="math-mono">xⱼ</span> diminue Z. Si tous sont ≥ 0, l&apos;optimum est atteint.
          </div>
        </div>
      )
    }

    if (topic === 'entering') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
          <div>
            <strong>1. Définition :</strong> La variable entrante est la variable hors base qui
            va quitter 0 pour entrer dans la base et améliorer la fonction objectif.
          </div>
          <div>
            <strong>2. Formule / Règle ({step.rule_used}) :</strong>{' '}
            <span className="math-mono">k = argmin {'{ c̄ⱼ < -ε }'}</span> (Dantzig) ou plus petit indice (Bland).
          </div>
          <div>
            <strong>3. Calcul ici :</strong>{' '}
            {step.entering_variable ? (
              <span className="math-mono">
                {step.entering_variable} sélectionnée avec c̄ ={' '}
                {fmtNum(step.reduced_costs[step.entering_variable])}
              </span>
            ) : (
              <span>Aucun coût réduit négatif : aucune variable n&apos;entre.</span>
            )}
          </div>
          <div>
            <strong>4. Interprétation :</strong> Augmenter{' '}
            <span className="math-mono">{step.entering_variable ?? '—'}</span> réduit Z le plus
            efficacement localement.
          </div>
        </div>
      )
    }

    if (topic === 'ratio_test') {
      const ratioStr = step.ratios
        ? step.basic_variables
            .map(
              (bv, i) =>
                `${bv}: ${step.ratios?.[i] === null ? '∞' : fmtNum(step.ratios?.[i])}`,
            )
            .join(' ; ')
        : 'Non applicable'
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
          <div>
            <strong>1. Définition :</strong> Le test du quotient minimum détermine l&apos;augmentation
            maximale de la variable entrante sans rendre aucune variable de base négative.
          </div>
          <div>
            <strong>2. Formule :</strong>{' '}
            <span className="math-mono">j = argmin {'{ b̄ᵢ / Pᵢ : Pᵢ > ε }'}</span> avec{' '}
            <span className="math-mono">P = B⁻¹ Aₗ</span>.
          </div>
          <div>
            <strong>3. Calcul ici :</strong> <span className="math-mono">{ratioStr}</span>
          </div>
          <div>
            <strong>4. Interprétation :</strong>{' '}
            {step.leaving_variable
              ? `La variable ${step.leaving_variable} s'annule la première et sort de la base.`
              : 'Aucun Pᵢ > 0 : la variable entrante peut croître indéfiniment (non borné).'}
          </div>
        </div>
      )
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
        <div>
          <strong>1. Définition :</strong> Le pivotage de Gauss-Jordan transforme la colonne
          entrante en vecteur unitaire de la base tout en préservant les solutions du système.
        </div>
        <div>
          <strong>2. Formule :</strong>{' '}
          <span className="math-mono">
            L_pivot ← L_pivot / p ; Lᵢ ← Lᵢ - M[i, col] · L_pivot
          </span>
        </div>
        <div>
          <strong>3. Calcul ici :</strong>{' '}
          {hasPivot ? (
            <span className="math-mono">
              Pivot p = {fmtNum(step.pivot_element)} (ligne {step.leaving_variable}, colonne{' '}
              {step.entering_variable})
            </span>
          ) : (
            <span>Aucun pivot à effectuer à cette étape terminale.</span>
          )}
        </div>
        <div>
          <strong>4. Interprétation :</strong> Le tableau suivant reflète la nouvelle Solution de
          Base Réalisable adjacente le long d&apos;une arête du polytope.
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="alert alert-info">
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            Phase {step.phase} — Itération {step.phase_iteration}{' '}
            <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
              ({step.rule_used})
            </span>
          </div>
          <div>{hideHighlights ? 'Mode apprentissage actif : identifiez la variable entrante, la variable sortante et le pivot ci-dessous.' : step.explanation}</div>
        </div>
      </div>

      {/* Mode apprentissage interactif (Section 10.B) */}
      {learningMode && hasPivot && (
        <div className="card" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
          <div className="card-header" style={{ marginBottom: 10 }}>
            <h4 className="card-title" style={{ fontSize: 14.5 }}>
              <Lightbulb size={16} color="var(--warning)" /> Mode apprentissage interactif
            </h4>
          </div>
          <div className="grid-4" style={{ alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                Variable entrante ?
              </label>
              <select
                className="select"
                style={{ width: '100%' }}
                value={guessEntering}
                onChange={(e) => setGuessEntering(e.target.value)}
              >
                <option value="">-- Choisir --</option>
                {step.non_basic_variables.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                Variable sortante ?
              </label>
              <select
                className="select"
                style={{ width: '100%' }}
                value={guessLeaving}
                onChange={(e) => setGuessLeaving(e.target.value)}
              >
                <option value="">-- Choisir --</option>
                {step.basic_variables.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                Élément pivot ?
              </label>
              <input
                type="text"
                className="input"
                style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                placeholder="ex: 2"
                value={guessPivot}
                onChange={(e) => setGuessPivot(e.target.value)}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={checkQuiz}>
              Vérifier ma réponse
            </button>
          </div>

          {quizChecked && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isEnteringCorrect ? <CheckCircle2 size={15} color="var(--success)" /> : <XCircle size={15} color="var(--danger)" />}
                <span>
                  Variable entrante : attendu <strong>{step.entering_variable}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isLeavingCorrect ? <CheckCircle2 size={15} color="var(--success)" /> : <XCircle size={15} color="var(--danger)" />}
                <span>
                  Variable sortante : attendu <strong>{step.leaving_variable}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isPivotCorrect ? <CheckCircle2 size={15} color="var(--success)" /> : <XCircle size={15} color="var(--danger)" />}
                <span>
                  Élément pivot : attendu <strong>{fmtNum(step.pivot_element)}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Boutons contextuels "Pourquoi ?" (Section 10.C) */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
          Comprendre cette étape :
        </span>
        {(
          [
            ['reduced_costs', 'Coûts réduits'],
            ['entering', 'Variable entrante'],
            ['ratio_test', 'Quotient minimum'],
            ['pivot', 'Pivot de Gauss-Jordan'],
          ] as [WhyTopic, string][]
        ).map(([topic, label]) => (
          <button
            key={topic}
            type="button"
            className={`btn btn-sm ${activeWhy === topic ? 'btn-primary' : ''}`}
            onClick={() => setActiveWhy((curr) => (curr === topic ? null : topic))}
          >
            <HelpCircle size={13} /> Pourquoi ? ({label})
          </button>
        ))}
      </div>

      {activeWhy && (
        <div className="alert alert-warning">
          <div style={{ flex: 1 }}>{renderWhyContent(activeWhy)}</div>
        </div>
      )}

      <div className="grid-4">
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Base courante (VB)</div>
          <div className="math-mono" style={{ fontWeight: 600, marginTop: 4 }}>
            {`{${step.basic_variables.join(', ')}}`}
          </div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Hors base (VHB)</div>
          <div className="math-mono" style={{ fontWeight: 600, marginTop: 4 }}>
            {`{${step.non_basic_variables.join(', ')}}`}
          </div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {step.phase === 1 ? 'Objectif auxiliaire (z_aux)' : 'Objectif z (standard / initial)'}
          </div>
          <div className="math-mono" style={{ fontWeight: 700, marginTop: 4, color: 'var(--accent-primary)' }}>
            {step.phase === 1
              ? fmtNum(step.objective_value)
              : `${fmtNum(step.objective_value)} / ${fmtNum(step.original_objective_value)}`}
          </div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Pivot (entrante → sortante)</div>
          <div className="math-mono" style={{ fontWeight: 600, marginTop: 4 }}>
            {hideHighlights
              ? 'Masqué (mode apprentissage)'
              : step.entering_variable && step.leaving_variable
                ? `${step.entering_variable} → ${step.leaving_variable} (${fmtNum(step.pivot_element)})`
                : step.entering_variable
                  ? `${step.entering_variable} (aucune sortante)`
                  : 'Arrêt (terminal)'}
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table tableau-table">
          <thead>
            <tr>
              <th>VB</th>
              {step.variable_names.map((vName, colIdx) => (
                <th
                  key={vName}
                  className={enteringCol === colIdx ? 'pivot-col' : undefined}
                >
                  {vName}
                  {enteringCol === colIdx && (
                    <span style={{ display: 'block', fontSize: 10, color: 'var(--warning)' }}>
                      entrante
                    </span>
                  )}
                </th>
              ))}
              <th>b̄ = B⁻¹b</th>
              <th>Ratio b̄ᵢ / Pᵢ</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: m }).map((_, rIdx) => {
              const row = step.tableau[rIdx]
              const isPivotRow = leavingRow === rIdx
              const ratioVal = step.ratios ? step.ratios[rIdx] : null
              return (
                <tr key={rIdx} className={isPivotRow ? 'pivot-row' : undefined}>
                  <td style={{ fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                    {step.basic_variables[rIdx]}
                    {isPivotRow && (
                      <span style={{ display: 'block', fontSize: 10, color: 'var(--accent-primary)' }}>
                        sortante
                      </span>
                    )}
                  </td>
                  {Array.from({ length: n }).map((__, cIdx) => {
                    const isPivotCol = enteringCol === cIdx
                    const isPivotElem = isPivotRow && isPivotCol
                    const classes = [
                      'num',
                      isPivotCol ? 'pivot-col' : '',
                      isPivotElem ? 'pivot-element' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                    return (
                      <td key={cIdx} className={classes}>
                        {fmtNum(row[cIdx])}
                      </td>
                    )
                  })}
                  <td className="num" style={{ fontWeight: 600 }}>
                    {fmtNum(row[n])}
                  </td>
                  <td className="num">
                    {hideHighlights
                      ? '—'
                      : step.ratios
                        ? ratioVal === null
                          ? '∞ (Pᵢ ≤ 0)'
                          : fmtNum(ratioVal)
                        : '—'}
                  </td>
                </tr>
              )
            })}
            <tr className="obj-row">
              <td>Coûts réduits c̄</td>
              {Array.from({ length: n }).map((_, cIdx) => (
                <td
                  key={cIdx}
                  className={`num ${enteringCol === cIdx ? 'pivot-col' : ''}`}
                  style={{
                    color:
                      step.tableau[m][cIdx] < -1e-9
                        ? 'var(--danger)'
                        : Math.abs(step.tableau[m][cIdx]) <= 1e-9 &&
                            !step.basic_variables.includes(step.variable_names[cIdx])
                          ? 'var(--warning)'
                          : undefined,
                  }}
                >
                  {fmtNum(step.tableau[m][cIdx])}
                </td>
              ))}
              <td className="num" style={{ color: 'var(--accent-primary)' }}>
                z = {fmtNum(step.tableau[m][n])}
              </td>
              <td className="num">—</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

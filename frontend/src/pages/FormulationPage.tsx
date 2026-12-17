import { useRef, useState, type ChangeEvent } from 'react'
import {
  AlertCircle,
  Calculator,
  ClipboardPaste,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react'
import { StandardFormPanel } from '../components/StandardFormPanel'
import { simplexApi } from '../services/api'
import type {
  AntiCyclingRule,
  ConstraintInput,
  ConstraintOperator,
  ExampleProblem,
  LPProblemInput,
  ParseTextResponse,
  StandardFormResponse,
  VariableRestriction,
} from '../types/simplex'
import { fmtLinearExpr, fmtNum } from '../utils/format'

interface FormulationPageProps {
  problem: LPProblemInput
  standardForm: StandardFormResponse | null
  examples: ExampleProblem[]
  loading: boolean
  error: string | null
  onChangeProblem: (next: LPProblemInput) => void
  onSelectExample: (ex: ExampleProblem) => void
  onTransformOnly: () => void
  onSolve: () => void
  onSolveProblem?: (next: LPProblemInput) => void
}

function parseCsvOrTextModel(rawText: string): LPProblemInput {
  const trimmed = rawText.trim()
  if (!trimmed) throw new Error('Le contenu importé est vide.')

  // Format JSON supporté directement
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as LPProblemInput
    if (!parsed.objective_coefficients || !parsed.constraints) {
      throw new Error('JSON invalide : champs objective_coefficients et constraints requis.')
    }
    return parsed
  }

  const cleanText = rawText.replace(/^\uFEFF/, '').trim()
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'))

  if (lines.length < 2) {
    throw new Error('Le fichier CSV doit contenir au moins 2 lignes (objectif + 1 contrainte).')
  }

  // Détecter le séparateur principal (; ou tabulation ou ,)
  const sample = lines[0]
  const sep = sample.includes(';') ? ';' : sample.includes('\t') ? '\t' : ','
  const splitRow = (line: string) =>
    line
      .split(sep)
      .map((s) => s.trim().replace(/^"|"$/g, ''))
      .filter((s, idx, arr) => !(s === '' && idx === arr.length - 1))

  // Ignorer les lignes d'en-tête purement textuelles
  const parsedRows = lines.map(splitRow)
  const isOp = (t: string) => {
    const n = t.replace('≤', '<=').replace('≥', '>=')
    return n === '<=' || n === '>=' || n === '='
  }
  const toNum = (t: string) => {
    const s = t.replace(',', '.').trim()
    if (s === '') return NaN
    return Number(s)
  }

  let optType: 'max' | 'min' = 'max'
  let objCoefs: number[] | null = null
  const constraints: ConstraintInput[] = []

  for (let r = 0; r < parsedRows.length; r++) {
    const row = parsedRows[r].filter((t) => t !== '')
    if (row.length === 0) continue

    const opIdx = row.findIndex(isOp)
    if (opIdx !== -1) {
      // Ligne de contrainte : [labels éventuels...] coefs... op rhs
      const opNorm = row[opIdx].replace('≤', '<=').replace('≥', '>=') as ConstraintOperator
      const beforeOp = row.slice(0, opIdx)
      const firstNumIdx = beforeOp.findIndex((t) => Number.isFinite(toNum(t)))
      if (firstNumIdx === -1) continue
      const coefs = beforeOp.slice(firstNumIdx).map(toNum)
      const afterOp = row.slice(opIdx + 1)
      const rhsToken = afterOp.find((t) => Number.isFinite(toNum(t)))
      if (coefs.some((v) => !Number.isFinite(v)) || rhsToken === undefined) {
        throw new Error(`Ligne ${r + 1} : valeurs numériques invalides dans la contrainte.`)
      }
      const label = firstNumIdx > 0 ? beforeOp.slice(0, firstNumIdx).join(' ') : `C${constraints.length + 1}`
      constraints.push({
        coefficients: coefs,
        operator: opNorm,
        rhs: toNum(rhsToken),
        name: label,
      })
    } else if (objCoefs === null) {
      // Ligne objectif potentielle (ignorer en-tête sans aucun nombre)
      const nums = row.map(toNum).filter((v) => Number.isFinite(v))
      if (nums.length === 0) continue
      const rowLower = row.map((t) => t.toLowerCase())
      if (rowLower.some((t) => t === 'min' || t === 'minimiser' || t === 'minimize')) optType = 'min'
      else if (rowLower.some((t) => t === 'max' || t === 'maximiser' || t === 'maximize')) optType = 'max'
      objCoefs = nums
    }
  }

  if (!objCoefs || objCoefs.length < 1 || objCoefs.length > 1000) {
    throw new Error('Ligne objectif invalide. Format attendu : max, c1, c2, ..., cn (ou c1, c2, ..., cn).')
  }
  if (constraints.length === 0) {
    throw new Error('Aucune contrainte valide détectée (opérateurs attendus : <=, >=, =).')
  }

  const nVars = objCoefs.length
  for (let i = 0; i < constraints.length; i++) {
    if (constraints[i].coefficients.length !== nVars) {
      throw new Error(
        `Contrainte ${i + 1} (${constraints[i].name}) : ${constraints[i].coefficients.length} coefficient(s) trouvé(s), attendu ${nVars}.`,
      )
    }
  }

  return {
    optimization_type: optType,
    objective_coefficients: objCoefs,
    variable_names: Array.from({ length: nVars }, (_, idx) => `x${idx + 1}`),
    variable_restrictions: Array.from({ length: nVars }, () => 'non_negative'),
    constraints,
    epsilon: 1e-9,
    max_iterations: 1000,
    anti_cycling_rule: 'dantzig_bland',
  }
}

export function FormulationPage({
  problem,
  standardForm,
  loading,
  error,
  onChangeProblem,
  onSolve,
  onSolveProblem,
}: FormulationPageProps) {
  const [localValidationError, setLocalValidationError] = useState<string | null>(null)
  const [importNotice, setImportNotice] = useState<string | null>(null)
  const [showAdvanced] = useState(false)
  const [showImportPanel, setShowImportPanel] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [genVars, setGenVars] = useState(100)
  const [genConstraints, setGenConstraints] = useState(20)
  const [nlText, setNlText] = useState('')
  const [nlParsing, setNlParsing] = useState(false)
  const [nlResult, setNlResult] = useState<ParseTextResponse | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleParseTextProblem = async (solveImmediately: boolean) => {
    if (!nlText.trim()) {
      setLocalValidationError('Veuillez saisir ou coller un problème linéaire en texte avant de lancer la conversion.')
      return
    }
    setNlParsing(true)
    setLocalValidationError(null)
    setImportNotice(null)
    try {
      const res = await simplexApi.parseText(nlText)
      setNlResult(res)
      onChangeProblem(res.problem)
      setImportNotice(res.summary_fr)
      if (solveImmediately) {
        if (onSolveProblem) {
          onSolveProblem(res.problem)
        } else {
          onSolve()
        }
      }
    } catch (err) {
      setLocalValidationError(
        err instanceof Error ? err.message : "Impossible d'analyser le texte fourni.",
      )
    } finally {
      setNlParsing(false)
    }
  }

  const nVars = problem.objective_coefficients.length
  const varNames = problem.variable_names ?? problem.objective_coefficients.map((_, i) => `x${i + 1}`)
  const restrictions: VariableRestriction[] =
    problem.variable_restrictions ?? Array.from({ length: nVars }, () => 'non_negative')

  const updateVarCount = (nextCount: number) => {
    const count = Math.max(1, Math.min(1000, nextCount))
    const nextObj = Array.from({ length: count }, (_, i) => problem.objective_coefficients[i] ?? 0)
    const nextNames = Array.from({ length: count }, (_, i) => varNames[i] ?? `x${i + 1}`)
    const nextRestr: VariableRestriction[] = Array.from(
      { length: count },
      (_, i) => restrictions[i] ?? 'non_negative',
    )
    const nextConstraints = problem.constraints.map((c) => ({
      ...c,
      coefficients: Array.from({ length: count }, (_, i) => c.coefficients[i] ?? 0),
    }))
    onChangeProblem({
      ...problem,
      objective_coefficients: nextObj,
      variable_names: nextNames,
      variable_restrictions: nextRestr,
      constraints: nextConstraints,
    })
  }

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const content = await file.text()
      const isCsv = file.name.toLowerCase().endsWith('.csv')
      let imported: LPProblemInput
      if (isCsv) {
        imported = parseCsvOrTextModel(content)
      } else {
        try {
          imported = parseCsvOrTextModel(content)
        } catch {
          const parsed = await simplexApi.parseText(content)
          imported = parsed.problem
        }
      }
      onChangeProblem(imported)
      setLocalValidationError(null)
      setImportNotice(
        `Modèle importé depuis "${file.name}" : ${imported.objective_coefficients.length} variable(s), ${imported.constraints.length} contrainte(s).`,
      )
      setShowImportPanel(false)
    } catch (err) {
      setLocalValidationError(err instanceof Error ? err.message : 'Erreur lors de la lecture du fichier.')
    } finally {
      e.target.value = ''
    }
  }

  const handlePasteImport = () => {
    try {
      const imported = parseCsvOrTextModel(pasteText)
      onChangeProblem(imported)
      setLocalValidationError(null)
      setImportNotice(
        `Modèle importé depuis le presse-papiers : ${imported.objective_coefficients.length} variable(s), ${imported.constraints.length} contrainte(s).`,
      )
      setShowImportPanel(false)
    } catch (err) {
      setLocalValidationError(err instanceof Error ? err.message : 'Format collé invalide.')
    }
  }

  const handleGenerateLargeModel = () => {
    const nv = Math.max(2, Math.min(1000, genVars))
    const mc = Math.max(1, Math.min(200, genConstraints))
    const obj = Array.from({ length: nv }, () => Math.floor(Math.random() * 20) + 1)
    const constraints: ConstraintInput[] = Array.from({ length: mc }, (_, r) => ({
      coefficients: Array.from({ length: nv }, () => Math.floor(Math.random() * 10)),
      operator: '<=',
      rhs: nv * 5 + Math.floor(Math.random() * 50) + 10,
      name: `C${r + 1}`,
    }))
    onChangeProblem({
      optimization_type: 'max',
      objective_coefficients: obj,
      variable_names: Array.from({ length: nv }, (_, i) => `x${i + 1}`),
      variable_restrictions: Array.from({ length: nv }, () => 'non_negative'),
      constraints,
      epsilon: 1e-9,
      max_iterations: 2000,
      anti_cycling_rule: 'dantzig_bland',
    })
    setLocalValidationError(null)
    setImportNotice(
      `Modèle aléatoire généré automatiquement : ${nv} variables, ${mc} contraintes (réalisable à l'origine).`,
    )
    setShowImportPanel(false)
  }

  const handleResetProblem = () => {
    onChangeProblem({
      optimization_type: 'max',
      objective_coefficients: [0, 0],
      variable_names: ['x1', 'x2'],
      variable_restrictions: ['non_negative', 'non_negative'],
      constraints: [
        { coefficients: [0, 0], operator: '<=', rhs: 0, name: 'C1' },
        { coefficients: [0, 0], operator: '<=', rhs: 0, name: 'C2' },
      ],
      epsilon: 1e-9,
      max_iterations: 1000,
      anti_cycling_rule: 'dantzig_bland',
    })
    setLocalValidationError(null)
    setImportNotice('Modèle réinitialisé (2 variables, 2 contraintes).')
  }

  const addConstraint = () => {
    onChangeProblem({
      ...problem,
      constraints: [
        ...problem.constraints,
        {
          coefficients: Array.from({ length: nVars }, () => 0),
          operator: '<=',
          rhs: 0,
          name: `C${problem.constraints.length + 1}`,
        },
      ],
    })
  }

  const removeConstraint = (idx: number) => {
    if (problem.constraints.length <= 1) return
    onChangeProblem({
      ...problem,
      constraints: problem.constraints.filter((_, i) => i !== idx),
    })
  }

  const updateObjectiveCoef = (idx: number, raw: string) => {
    const val = raw === '' || raw === '-' ? 0 : Number(raw)
    const next = [...problem.objective_coefficients]
    next[idx] = Number.isFinite(val) ? val : 0
    onChangeProblem({ ...problem, objective_coefficients: next })
  }

  const updateVarName = (idx: number, val: string) => {
    const next = [...varNames]
    next[idx] = val
    onChangeProblem({ ...problem, variable_names: next })
  }

  const updateRestriction = (idx: number, val: VariableRestriction) => {
    const next = [...restrictions]
    next[idx] = val
    onChangeProblem({ ...problem, variable_restrictions: next })
  }

  const updateConstraintCoef = (cIdx: number, vIdx: number, raw: string) => {
    const val = raw === '' || raw === '-' ? 0 : Number(raw)
    const next = problem.constraints.map((c, i) => {
      if (i !== cIdx) return c
      const nextCoefs = [...c.coefficients]
      nextCoefs[vIdx] = Number.isFinite(val) ? val : 0
      return { ...c, coefficients: nextCoefs }
    })
    onChangeProblem({ ...problem, constraints: next })
  }

  const updateConstraintOp = (cIdx: number, op: ConstraintOperator) => {
    onChangeProblem({
      ...problem,
      constraints: problem.constraints.map((c, i) => (i === cIdx ? { ...c, operator: op } : c)),
    })
  }

  const updateConstraintRhs = (cIdx: number, raw: string) => {
    const val = raw === '' || raw === '-' ? 0 : Number(raw)
    onChangeProblem({
      ...problem,
      constraints: problem.constraints.map((c, i) =>
        i === cIdx ? { ...c, rhs: Number.isFinite(val) ? val : 0 } : c,
      ),
    })
  }

  const validateBeforeAction = (): boolean => {
    const trimmed = varNames.map((v) => v.trim())
    if (trimmed.some((v) => !v)) {
      setLocalValidationError('Tous les noms de variables doivent être renseignés.')
      return false
    }
    if (new Set(trimmed).size !== trimmed.length) {
      setLocalValidationError('Les noms des variables de décision doivent être distincts.')
      return false
    }
    const allFinite =
      problem.objective_coefficients.every(Number.isFinite) &&
      problem.constraints.every((c) => Number.isFinite(c.rhs) && c.coefficients.every(Number.isFinite))
    if (!allFinite) {
      setLocalValidationError('Tous les coefficients et seconds membres doivent être des nombres réels finis.')
      return false
    }
    setLocalValidationError(null)
    return true
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {(localValidationError || error) && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <div>{localValidationError ?? error}</div>
        </div>
      )}

      {importNotice && (
        <div className="alert alert-success">
          <div>{importNotice}</div>
        </div>
      )}

      <div
        className="hero-card"
        style={{ position: 'relative', overflow: 'hidden', minHeight: 170 }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 400 220"
          style={{
            position: 'absolute',
            right: 18,
            top: 4,
            width: 320,
            opacity: 0.72,
            pointerEvents: 'none',
          }}
        >
          <g stroke="rgba(255,255,255,0.38)" strokeWidth="1.5">
            <polygon points="40,185 180,205 180,115" fill="rgba(45,212,191,0.28)" />
            <polygon points="180,205 320,165 180,115" fill="rgba(124,92,255,0.34)" />
            <polygon points="320,165 290,70 180,115" fill="rgba(45,212,191,0.18)" />
            <polygon points="290,70 155,26 180,115" fill="rgba(124,92,255,0.42)" />
            <polygon points="155,26 70,88 180,115" fill="rgba(45,212,191,0.26)" />
            <polygon points="70,88 40,185 180,115" fill="rgba(124,92,255,0.2)" />
          </g>
          <polyline points="40,185 70,88 155,26" fill="none" stroke="#FBBF24" strokeWidth="3.5" />
          <circle cx="155" cy="26" r="7" fill="#FBBF24" />
          <circle cx="40" cy="185" r="5" fill="#fff" />
        </svg>
        <div style={{ position: 'relative', maxWidth: 620 }}>
          <p className="maquette-kicker">Programmation linéaire · méthode du simplexe</p>
          <h1 style={{ margin: '0 0 10px', fontSize: 32, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
            Trouvez le meilleur plan, <span style={{ color: '#FBBF24' }}>sommet après sommet</span>.
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Modélisez jusqu&apos;à <strong>1000 variables</strong>, importez depuis CSV/JSON/Excel ou
            saisissez manuellement : chaque étape est visible, expliquée et vérifiable.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <button
            type="button"
            className="btn"
            disabled={loading}
            onClick={handleResetProblem}
            title="Réinitialiser les variables et contraintes"
          >
            <Trash2 size={15} /> Réinitialiser
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={() => {
              if (validateBeforeAction()) onSolve()
            }}
          >
            <Calculator size={15} />
            {loading ? 'Résolution…' : 'Résoudre par le simplexe'}
          </button>
        </div>
      </div>

      {/* Assistant Texte -> Variables & Contraintes */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <Sparkles size={17} color="var(--accent-amber, #FBBF24)" /> Assistant Texte → Simplexe (Équations ou Énoncé)
            </h3>
            <p className="card-subtitle">
              Collez un problème sous forme d&apos;équations ou d&apos;énoncé en français/anglais : la plateforme extrait automatiquement les variables, l&apos;objectif et les contraintes.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setNlText(
                  'Max Z = 4x1 + 3x2\ns.c.\nx1 + x2 <= 40\n2x1 + x2 <= 60\nx1, x2 >= 0',
                )
              }
            >
              Exemple Équations
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setNlText(
                  "Un atelier fabrique des tables et des chaises. Chaque table rapporte 40€ et chaque chaise rapporte 30€. Une table nécessite 2h de coupe et 1h d'assemblage. Une chaise nécessite 1h de coupe et 1h d'assemblage. On dispose de 40h de coupe et 30h d'assemblage.",
                )
              }
            >
              Exemple Énoncé (Atelier)
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setNlText(
                  'Minimiser f = 6x1 + 8x2\nsous contraintes :\n2x1 + 3x2 >= 12\n4x1 + 2x2 >= 16\nx1, x2 >= 0',
                )
              }
            >
              Exemple Minimisation
            </button>
          </div>
        </div>

        <textarea
          className="input math-mono"
          rows={4}
          style={{ width: '100%', fontSize: 13, lineHeight: 1.55 }}
          placeholder={`Ex. 1 (Équations) :\nMax Z = 3x1 + 5x2\nx1 <= 4\n2x2 <= 12\n3x1 + 2x2 <= 18\n\nEx. 2 (Énoncé) :\nUn atelier fabrique des tables et des chaises. Chaque table rapporte 40€ et chaque chaise 30€...`}
          value={nlText}
          onChange={(e) => setNlText(e.target.value)}
        />

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={nlParsing || loading}
            onClick={() => handleParseTextProblem(true)}
          >
            <Calculator size={14} /> {nlParsing ? 'Analyse…' : 'Transformer & Résoudre (Simplexe)'}
          </button>
          {nlResult && (
            <span className="badge badge-info">
              {nlResult.detected_mode === 'equations' ? 'Mode Équations' : 'Mode Langage Naturel'}
            </span>
          )}
        </div>

        {nlResult && nlResult.warnings.length > 0 && (
          <div className="alert alert-warning" style={{ marginTop: 12 }}>
            <div>
              <strong>Vérification recommandée :</strong>
              <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                {nlResult.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Panneau d'importation automatique depuis une source externe */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: showImportPanel ? 14 : 0 }}>
          <div>
            <h3 className="card-title">
              <FileSpreadsheet size={17} color="var(--accent-primary)" /> Alimentation automatique (CSV / JSON / Excel / Générateur)
            </h3>
            <p className="card-subtitle">
              Importez instantanément jusqu&apos;à 1000 variables sans saisie manuelle.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              style={{ display: 'none' }}
              onChange={handleFileImport}
            />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileSpreadsheet size={14} /> Importer fichier CSV / JSON
            </button>
          </div>
        </div>

        {showImportPanel && (
          <div className="grid-2" style={{ paddingTop: 14, borderTop: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                Coller depuis Excel / CSV (ligne 1 = objectif, suivantes = contraintes)
              </div>
              <textarea
                className="input math-mono"
                rows={5}
                style={{ width: '100%', fontSize: 12.5 }}
                placeholder={`max, 4, 3\n1, 1, <=, 40\n2, 1, <=, 60`}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
              <button type="button" className="btn btn-sm btn-primary" onClick={handlePasteImport}>
                <ClipboardPaste size={14} /> Charger les données collées
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                Générateur automatique de grand modèle (jusqu&apos;à 1000 variables)
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Variables (N)</label>
                  <input
                    type="number"
                    min={2}
                    max={1000}
                    className="input input-num"
                    value={genVars}
                    onChange={(e) => setGenVars(parseInt(e.target.value || '100', 10))}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>Contraintes (M)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    className="input input-num"
                    value={genConstraints}
                    onChange={(e) => setGenConstraints(parseInt(e.target.value || '20', 10))}
                  />
                </div>
              </div>
              <button type="button" className="btn btn-sm btn-success" onClick={handleGenerateLargeModel}>
                <Wand2 size={14} /> Générer {genVars} variables × {genConstraints} contraintes
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Étape 1 — Formulation du problème (P₀)</h2>
            <p className="card-subtitle">
              Modèle actif : {nVars} variable(s), {problem.constraints.length} contrainte(s).
            </p>
          </div>
        </div>

        <div className="grid-3" style={{ marginBottom: 18 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Type d&apos;optimisation
            </label>
            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                className={`segmented-btn ${problem.optimization_type === 'max' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onChangeProblem({ ...problem, optimization_type: 'max' })}
              >
                Maximiser (max Z)
              </button>
              <button
                type="button"
                className={`segmented-btn ${problem.optimization_type === 'min' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onChangeProblem({ ...problem, optimization_type: 'min' })}
              >
                Minimiser (min Z)
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Nombre de variables de décision (1 – 1000)
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              className="input"
              style={{ width: '100%' }}
              value={nVars}
              onChange={(e) => updateVarCount(parseInt(e.target.value || '1', 10))}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
              Méthode de résolution
            </label>
            <select
              className="select"
              style={{ width: '100%' }}
              defaultValue="auto"
              aria-label="Méthode de résolution"
            >
              <option value="auto">Automatique (recommandé)</option>
              <option value="classic">Simplexe classique</option>
              <option value="big_m">Grand M symbolique</option>
              <option value="two_phase">Deux phases (Phase I &amp; II)</option>
            </select>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid-2" style={{ marginBottom: 18, padding: 12, borderRadius: 8, backgroundColor: 'var(--bg-surface-muted)' }}>
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                Stratégie anti-cyclage
              </label>
              <select
                className="select"
                style={{ width: '100%' }}
                value={problem.anti_cycling_rule ?? 'dantzig_bland'}
                onChange={(e) =>
                  onChangeProblem({
                    ...problem,
                    anti_cycling_rule: e.target.value as AntiCyclingRule,
                  })
                }
              >
                <option value="dantzig_bland">Dantzig + Bland (recommandé)</option>
                <option value="bland">Règle de Bland stricte</option>
                <option value="dantzig">Règle de Dantzig (cours)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                Tolérance numérique (ε)
              </label>
              <select
                className="select"
                style={{ width: '100%' }}
                value={problem.epsilon ?? 1e-9}
                onChange={(e) =>
                  onChangeProblem({
                    ...problem,
                    epsilon: parseFloat(e.target.value),
                  })
                }
              >
                <option value={1e-12}>1e-12 (très stricte)</option>
                <option value={1e-9}>1e-9 (standard)</option>
                <option value={1e-6}>1e-6 (souple)</option>
              </select>
            </div>
          </div>
        )}

        {/* Fonction objectif écrite comme une équation naturelle */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
            Fonction objectif :
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: 8,
              backgroundColor: 'var(--bg-surface-muted)',
              border: '1px solid var(--border-color)',
              maxHeight: 220,
              overflowY: 'auto',
            }}
          >
            <span className="math-mono" style={{ fontWeight: 700, fontSize: 15 }}>
              {problem.optimization_type === 'max' ? 'max Z =' : 'min Z ='}
            </span>
            {problem.objective_coefficients.map((coef, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {idx > 0 && <span className="math-mono" style={{ fontWeight: 700 }}>+</span>}
                <input
                  type="number"
                  step="any"
                  className="input input-num"
                  aria-label={`Coefficient objectif de ${varNames[idx]}`}
                  value={coef}
                  onChange={(e) => updateObjectiveCoef(idx, e.target.value)}
                />
                <span className="math-mono" style={{ fontWeight: 600 }}>
                  {varNames[idx]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Matrice des contraintes */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              Contraintes linéaires ({problem.constraints.length})
            </div>
            <button type="button" className="btn btn-sm" onClick={addConstraint}>
              <Plus size={14} /> Ajouter une contrainte
            </button>
          </div>

          <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  {varNames.map((v, i) => (
                    <th key={i} className="math-mono">{v}</th>
                  ))}
                  <th>Sens</th>
                  <th>Second membre (bᵢ)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {problem.constraints.map((c, cIdx) => (
                  <tr key={cIdx}>
                    <td style={{ fontWeight: 600, color: 'var(--text-muted)' }}>C{cIdx + 1}</td>
                    {c.coefficients.map((val, vIdx) => (
                      <td key={vIdx}>
                        <input
                          type="number"
                          step="any"
                          className="input input-num"
                          aria-label={`Contrainte ${cIdx + 1}, variable ${varNames[vIdx]}`}
                          value={val}
                          onChange={(e) => updateConstraintCoef(cIdx, vIdx, e.target.value)}
                        />
                      </td>
                    ))}
                    <td>
                      <select
                        className="select math-mono"
                        value={c.operator}
                        aria-label={`Opérateur contrainte ${cIdx + 1}`}
                        onChange={(e) =>
                          updateConstraintOp(cIdx, e.target.value as ConstraintOperator)
                        }
                      >
                        <option value="<=">≤</option>
                        <option value=">=">≥</option>
                        <option value="=">=</option>
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        step="any"
                        className="input input-num"
                        aria-label={`Second membre contrainte ${cIdx + 1}`}
                        value={c.rhs}
                        onChange={(e) => updateConstraintRhs(cIdx, e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger-outline"
                        disabled={problem.constraints.length <= 1}
                        onClick={() => removeConstraint(cIdx)}
                        title="Supprimer cette contrainte"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Restrictions sur les variables */}
        {nVars <= 30 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              Noms et signes des variables (par défaut ≥ 0)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {varNames.map((name, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <input
                    type="text"
                    className="input"
                    style={{ width: 64, fontFamily: 'var(--font-mono)', fontWeight: 600 }}
                    value={name}
                    aria-label={`Nom de la variable ${idx + 1}`}
                    onChange={(e) => updateVarName(idx, e.target.value)}
                  />
                  <select
                    className="select"
                    value={restrictions[idx]}
                    aria-label={`Restriction de signe pour ${name}`}
                    onChange={(e) => updateRestriction(idx, e.target.value as VariableRestriction)}
                  >
                    <option value="non_negative">≥ 0 (standard)</option>
                    <option value="unrestricted">∈ ℝ (libre / nnp)</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="math-block">
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
            Aperçu mathématique du problème saisi :
          </div>
          {nVars <= 25 ? (
            <>
              <div style={{ fontWeight: 700 }}>
                {problem.optimization_type === 'max' ? 'max' : 'min'} Z ={' '}
                {fmtLinearExpr(problem.objective_coefficients, varNames)}
              </div>
              {problem.constraints.slice(0, 15).map((c, i) => (
                <div key={i}>
                  {fmtLinearExpr(c.coefficients, varNames)} {c.operator} {fmtNum(c.rhs)}
                </div>
              ))}
            </>
          ) : (
            <div>
              Modèle de grande dimension : {problem.optimization_type === 'max' ? 'Maximisation' : 'Minimisation'} sur{' '}
              <strong>{nVars}</strong> variables et <strong>{problem.constraints.length}</strong> contraintes.
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--border-color)',
          }}
        >
          <button
            type="button"
            className="btn"
            disabled={loading}
            onClick={handleResetProblem}
            title="Réinitialiser les variables et contraintes"
          >
            <Trash2 size={15} /> Réinitialiser
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading}
            onClick={() => {
              if (validateBeforeAction()) onSolve()
            }}
          >
            <Calculator size={15} />
            {loading ? 'Résolution…' : 'Résoudre par le simplexe'}
          </button>
        </div>
      </div>

      {standardForm && <StandardFormPanel standardForm={standardForm} />}
    </div>
  )
}

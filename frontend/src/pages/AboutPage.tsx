import { Info } from 'lucide-react'

export function AboutPage() {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <Info size={18} /> À propos de SimplexLab
          </h2>
          <p className="card-subtitle">
            SimplexLab — Comprendre, Visualiser et Maîtriser la Méthode du Simplexe.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14, lineHeight: 1.65 }}>
        <p style={{ margin: 0 }}>
          <strong>SimplexLab</strong> est une application web académique dédiée à l&apos;enseignement
          et à la compréhension approfondie de la Programmation Linéaire. Le moteur de résolution est
          entièrement implémenté manuellement en Python (avec NumPy uniquement pour le calcul matriciel),
          sans recours à aucun solveur externe.
        </p>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          <strong>Architecture :</strong> Frontend React + TypeScript + Vite + Plotly.js ↔ API REST FastAPI + Pydantic ↔ Moteur Simplexe Python.
        </p>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          <strong>Référence mathématique principale :</strong> Y. Hamam &amp; H. Talbot,{' '}
          <em>Introduction à la Programmation Mathématique — Programmation Linéaire et Optimisation Combinatoire</em>, Groupe E.S.I.E.E.
        </p>
      </div>
    </div>
  )
}

import { BookOpen, PlayCircle } from 'lucide-react'

export function DocumentationPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Section Vidéo & Histoire de la méthode du Simplexe */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <PlayCircle size={18} color="var(--accent-primary)" /> Histoire de la méthode du Simplexe
            </h2>
            <p className="card-subtitle">
              Découvrez les origines de la programmation linéaire, de George Dantzig (1947) aux applications modernes.
            </p>
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div
            style={{
              position: 'relative',
              width: '100%',
              paddingBottom: '56.25%',
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid var(--border-color)',
              backgroundColor: 'rgba(6, 12, 30, 0.7)',
            }}
          >
            <iframe
              src="https://www.youtube.com/embed/M8POtpPtQZc"
              title="Histoire et principe de la méthode du Simplexe"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                border: 0,
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5, lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--accent-primary)' }}>
              Repères historiques clés
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li>
                <strong>1939 — Leonid Kantorovitch :</strong> formule les premiers problèmes d&apos;optimisation linéaire pour la planification industrielle.
              </li>
              <li>
                <strong>1947 — George B. Dantzig :</strong> invente l&apos;<strong>algorithme du simplexe</strong> pour l&apos;US Air Force afin d&apos;optimiser la logistique et le ravitaillement.
              </li>
              <li>
                <strong>1972 — Klee &amp; Minty :</strong> démontrent que le simplexe peut être exponentiel dans le pire cas, tout en restant ultra-rapide en pratique.
              </li>
              <li>
                <strong>1975 — Prix Nobel d&apos;Économie :</strong> attribué à Kantorovitch et Koopmans pour leurs travaux sur l&apos;allocation optimale des ressources.
              </li>
              <li>
                <strong>1984 — Narendra Karmarkar :</strong> introduit les méthodes de points intérieurs, complétant le simplexe pour les très grands systèmes.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <BookOpen size={18} /> Documentation mathématique et architecturale
            </h2>
            <p className="card-subtitle">
              Méthodologie fidèle au cours de référence : <em>Introduction à la Programmation Mathématique</em> (Y. Hamam &amp; H. Talbot).
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: 14, lineHeight: 1.65 }}>
          <section>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5 }}>1. Passage à la forme standard (P₀ → P₁)</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Tout problème de programmation linéaire est ramené à la forme standard de minimisation :
              <span className="math-mono"> min Z = cᵀx</span> sous contraintes <span className="math-mono">Ax = b</span>,{' '}
              <span className="math-mono">x ≥ 0</span> avec <span className="math-mono">b ≥ 0</span>.
            </p>
            <ul style={{ margin: '8px 0 0', paddingLeft: 20, color: 'var(--text-secondary)' }}>
              <li>Les contraintes avec second membre négatif (<span className="math-mono">bᵢ &lt; 0</span>) sont multipliées par -1 (avec inversion ≤ ↔ ≥).</li>
              <li>Une maximisation est convertie en minimisation en multipliant la fonction objectif par -1.</li>
              <li>Les variables libres (nnp) sont décomposées en <span className="math-mono">xᵢ = xᵢ⁺ - xᵢ⁻</span> avec <span className="math-mono">xᵢ⁺, xᵢ⁻ ≥ 0</span>.</li>
              <li>Contraintes ≤ : ajout d&apos;une variable de manque <span className="math-mono">+sᵢ</span>.</li>
              <li>Contraintes ≥ : ajout d&apos;une variable d&apos;excès <span className="math-mono">-eᵢ</span> et d&apos;une variable artificielle <span className="math-mono">+aᵢ</span>.</li>
              <li>Contraintes = : ajout d&apos;une variable artificielle <span className="math-mono">+aᵢ</span>.</li>
            </ul>
          </section>

          <section>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5 }}>2. Méthode du simplexe en deux phases</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              En <strong>Phase I</strong>, on minimise la somme des variables artificielles <span className="math-mono">z_aux = ∑ aₖ</span>.
              Si <span className="math-mono">z_aux* &gt; ε</span>, le problème est irréalisable. Sinon, les variables artificielles
              sont retirées (avec pivotage dégénéré ou suppression de ligne redondante si nécessaire) pour lancer la <strong>Phase II</strong> sur l&apos;objectif initial.
            </p>
          </section>

          <section>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5 }}>3. Critères d&apos;itération et anti-cyclage</h3>
            <ul style={{ margin: '6px 0 0', paddingLeft: 20, color: 'var(--text-secondary)' }}>
              <li><strong>Coûts réduits :</strong> <span className="math-mono">c̄ₑᵀ = cₑᵀ - c_bᵀ B⁻¹ E</span>. En minimisation, l&apos;optimum est atteint lorsque <span className="math-mono">c̄ ≥ -ε</span>.</li>
              <li><strong>Variable entrante :</strong> règle de Dantzig (coût réduit le plus négatif) avec bascule automatique sur la règle de Bland en cas de dégénérescence.</li>
              <li><strong>Test du quotient minimum :</strong> <span className="math-mono">j = argmin {'{ b̄ᵢ / Pᵢ : Pᵢ > ε }'}</span> où <span className="math-mono">P = B⁻¹ Aₗ</span>. Si tous les <span className="math-mono">Pᵢ ≤ ε</span>, la solution est non bornée.</li>
            </ul>
          </section>

          <section>
            <h3 style={{ margin: '0 0 6px', fontSize: 15.5 }}>4. Transparence des modules Python (Backend)</h3>
            <div className="math-block" style={{ fontSize: 12.5 }}>
              <div>• <strong>standard_form.py</strong> — Transformation P₀ → P₁, normalisation et trace pédagogique.</div>
              <div>• <strong>tableau.py</strong> — Représentation matricielle (B⁻¹, b̄, c̄, z) et construction du tableau.</div>
              <div>• <strong>pivot.py</strong> — Sélection entrante (Dantzig/Bland), test du quotient, pivotage de Gauss-Jordan.</div>
              <div>• <strong>phase_one.py</strong> — Recherche de SBR initiale et nettoyage des variables artificielles.</div>
              <div>• <strong>phase_two.py</strong> — Optimisation principale et détection des optima multiples / non-bornitude.</div>
              <div>• <strong>graphical.py</strong> — Intersection exacte de demi-plans 2D (Sutherland-Hodgman) et cône de récession.</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

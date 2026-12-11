# SimplexLab — Solveur Pédagogique de Programmation Linéaire par la Méthode du Simplexe

> **SimplexLab — Comprendre, Visualiser et Maîtriser la Méthode du Simplexe.**

Application web académique complète dédiée à la résolution et à l'enseignement de la **Programmation Linéaire (PL)** par l'algorithme du **Simplexe en deux phases**, implémenté intégralement *from scratch* en Python selon les conventions mathématiques du cours de référence *Introduction à la Programmation Mathématique* (Y. Hamam & H. Talbot, Groupe E.S.I.E.E.).

---

## 1. Objectifs du projet

- **Rigueur mathématique** : implémentation manuelle complète du Simplexe (sans utiliser `scipy.optimize.linprog`, PuLP, OR-Tools ou CVXPY).
- **Pédagogie active** : explication dynamique de chaque étape (passage à la forme standard $P_0 \to P_1$, Phase I, transition Phase I $\to$ Phase II, coûts réduits, test du quotient minimum, pivotage de Gauss-Jordan).
- **Mode apprentissage interactif & boutons « Pourquoi ? »** : l'étudiant peut tester son raisonnement (variable entrante, variable sortante, élément pivot) avant de révéler la solution et consulter à tout moment la définition, la formule et le calcul numérique associé.
- **Analyse graphique 2D exacte** : calcul géométrique exact de la région réalisable (intersection de demi-plans par découpage de Sutherland-Hodgman et cône de récession), droite objectif mobile et comparaison directe avec la méthode algébrique.

---

## 2. Technologies utilisées

### Backend
- **Python 3**
- **FastAPI** (API REST)
- **NumPy** (opérations matricielles uniquement)
- **Pydantic** (validation stricte des données)
- **Pytest & HTTPX** (tests unitaires et d'intégration)

### Frontend
- **React 18** + **TypeScript**
- **Vite**
- **Plotly.js** (`plotly.js-dist-min`) pour les graphiques mathématiques interactifs
- **Lucide React** pour l'iconographie

---

## 3. Architecture du projet

```text
simplex solver/
├── Methode simplexe.pdf              # Document mathématique de référence
├── README.md                         # Documentation complète
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py                   # Application FastAPI + CORS
│       ├── core/config.py            # Tolérance ε et limites par défaut
│       ├── models/schemas.py         # Modèles Pydantic (requêtes / réponses)
│       ├── api/routes.py             # Endpoints REST (/api/solve, /api/standard-form, /api/graphical, /api/examples)
│       ├── simplex/
│       │   ├── standard_form.py      # Passage P₀ → P₁ (normalisation, nnp, manque, excès, artificielles)
│       │   ├── tableau.py            # Représentation du tableau (B⁻¹, b̄, c̄, z)
│       │   ├── pivot.py              # Sélection entrante (Dantzig / Bland), ratios, pivotage Gauss-Jordan
│       │   ├── phase_one.py          # Phase I + retrait des variables artificielles
│       │   ├── phase_two.py          # Phase II + détection optima multiples & non-bornitude
│       │   ├── results.py            # Assemblage et interprétation des résultats
│       │   └── simplex_solver.py     # Orchestrateur principal
│       ├── services/
│       │   ├── graphical.py          # Solveur géométrique 2D exact
│       │   └── examples.py           # 8 exemples prédéfinis et vérifiés
│       └── tests/                    # Suite de tests Pytest (30 tests)
└── frontend/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── types/simplex.ts          # Types TypeScript
        ├── services/api.ts           # Client HTTP REST
        ├── utils/format.ts           # Formatage mathématique
        ├── components/               # Sidebar, StandardFormPanel, SimplexTableauView, PlotlyGraph
        ├── pages/                    # Dashboard, Formulation, Solver, Graphical, Results, Examples, Documentation, About
        └── styles/theme.css          # Thème clair/sombre académique
```

---

## 4. Installation et lancement

### Prérequis
- Python 3.10+
- Node.js 18+ et npm

### Lancement rapide en un clic (Windows)

- **Double-cliquez sur `start.bat`** (ou exécutez `.\start.ps1` dans PowerShell) : lance automatiquement le backend FastAPI (`:8000`), le frontend Vite (`:5173`) et ouvre l'application dans votre navigateur.
- **Double-cliquez sur `run_tests.bat`** : exécute l'ensemble des tests backend (`pytest`) et vérifie le build TypeScript/Vite.

### Lancement manuel

#### Backend (FastAPI)

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

L'API sera accessible sur `http://127.0.0.1:8000` (documentation OpenAPI : `http://127.0.0.1:8000/docs`).

### Lancer le Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

L'interface web sera accessible sur `http://localhost:5173` (le proxy Vite redirige automatiquement `/api/*` vers `http://127.0.0.1:8000`).

---

## 5. Méthodologie mathématique implémentée

### Forme standard ($P_1$)
Conformément au document de référence :
$$\min \; Z = c^T x \quad \text{sous} \quad Ax = b, \quad x \ge 0 \quad (b \ge 0)$$

1. **Normalisation ($b_i < 0$)** : multiplication de la contrainte par $-1$ et inversion du sens de l'inégalité ($\le \leftrightarrow \ge$).
2. **Maximisation** : conversion en minimisation par multiplication de la fonction objectif par $-1$ ($Z_{\text{orig}} = -Z_{\text{std}}$).
3. **Variables libres (nnp)** : substitution $x_i = x_i^+ - x_i^-$ avec $x_i^+, x_i^- \ge 0$.
4. **Variables d'écart et artificielles** :
   - Contrainte $\le$ : variable de manque $+s_i \ge 0$.
   - Contrainte $\ge$ : variable d'excès $-e_i \ge 0$ et variable artificielle $+a_i \ge 0$.
   - Contrainte $=$ : variable artificielle $+a_i \ge 0$.

### Algorithme du Simplexe en deux phases
- **Phase I** (`phase_one.py`) : minimise $z_{\text{aux}} = \sum a_k$. Si $z_{\text{aux}}^* > \varepsilon$, le problème est **irréalisable**. Sinon, les variables artificielles sont sorties de la base (pivotage dégénéré ou élimination de contrainte redondante) avant la Phase II.
- **Phase II** (`phase_two.py`) :
  - **Coûts réduits** : $\bar{c}_e^T = c_e^T - c_b^T B^{-1} E$. Optimalité atteinte lorsque $\bar{c}_j \ge -\varepsilon$ pour tout $j$.
  - **Variable entrante** : règle de Dantzig ($\arg\min \{\bar{c}_j < -\varepsilon\}$) avec bascule automatique vers la **règle de Bland** dès qu'une dégénérescence est rencontrée afin d'éviter tout cyclage.
  - **Test du quotient minimum** : $j = \arg\min_{i : P_i > \varepsilon} \frac{\bar{b}_i}{P_i}$ avec $P = B^{-1} A_l$. Si tous les $P_i \le \varepsilon$, le problème est **non borné**.
  - **Optima multiples** : détectés lorsque des variables hors base possèdent un coût réduit nul ($|\bar{c}_k| \le \varepsilon$) conduisant à d'autres sommets optimaux distincts.

### Représentation graphique 2D (`graphical.py`)
- Calcul exact des sommets extrêmes par intersection des droites frontières et filtrage par tous les demi-plans (y compris non-négativité).
- Calcul exact de la bornitude via l'analyse du cône de récession en 2D.
- Découpage exact du polygone réalisable dans la fenêtre d'affichage par l'algorithme de **Sutherland-Hodgman**.

---

## 6. Exécution des tests automatisés

```bash
cd backend
python -m pytest -v
```

La suite de **30 tests** vérifie :
- La mise sous forme standard (normalisation $b < 0$, variables libres, manque/excès/artificielles).
- Tous les cas limites du simplexe : optimum unique, optima multiples, infaisabilité, non-bornitude, contraintes redondantes, tolérance $\varepsilon$, et prévention du cyclage (problème de Beale).
- La cohérence indépendante du module graphique 2D.
- L'ensemble des 8 exemples prédéfinis via les endpoints FastAPI.

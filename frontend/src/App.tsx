import { useEffect, useState } from 'react'
import { AlertCircle, Calculator, Menu, TrendingUp } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { SupportChatWidget } from './components/SupportChatWidget'
import { WorkflowStepper } from './components/WorkflowStepper'
import { AboutPage } from './pages/AboutPage'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { DocumentationPage } from './pages/DocumentationPage'
import { ExamplesPage } from './pages/ExamplesPage'
import { FormulationPage } from './pages/FormulationPage'
import { GraphicalPage } from './pages/GraphicalPage'
import { ResultsPage } from './pages/ResultsPage'
import { SolverPage } from './pages/SolverPage'
import { getStoredToken, setStoredToken, simplexApi } from './services/api'
import type {
  AppPage,
  ExampleProblem,
  GraphicalResponse,
  LPProblemInput,
  SimplexResultResponse,
  StandardFormResponse,
  UserProfile,
} from './types/simplex'

const DEFAULT_PROBLEM: LPProblemInput = {
  optimization_type: 'max',
  objective_coefficients: [4, 3],
  variable_names: ['x1', 'x2'],
  variable_restrictions: ['non_negative', 'non_negative'],
  constraints: [
    { coefficients: [1, 1], operator: '<=', rhs: 40, name: 'Cuir' },
    { coefficients: [2, 1], operator: '<=', rhs: 60, name: 'Travail' },
  ],
  epsilon: 1e-9,
  max_iterations: 1000,
  anti_cycling_rule: 'dantzig_bland',
}

const PAGE_TITLES: Record<AppPage, string> = {
  dashboard: 'Tableau de bord',
  formulation: 'Formulation du problème & Forme standard',
  solver: 'Solveur du simplexe (Tableaux & Itérations)',
  graphical: 'Méthode graphique 2D',
  results: 'Résultats & Analyse mathématique',
  examples: 'Exemples prédéfinis',
  documentation: 'Documentation mathématique',
  about: 'À propos de SimplexLab',
}

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [showAuthModal, setShowAuthModal] = useState(true)
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard')
  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  const [mobileOpen, setMobileOpen] = useState(false)

  const [problem, setProblem] = useState<LPProblemInput>(DEFAULT_PROBLEM)
  const [standardForm, setStandardForm] = useState<StandardFormResponse | null>(null)
  const [solution, setSolution] = useState<SimplexResultResponse | null>(null)
  const [graphical, setGraphical] = useState<GraphicalResponse | null>(null)
  const [examples, setExamples] = useState<ExampleProblem[]>([])

  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    simplexApi
      .health()
      .then(() => setBackendHealthy(true))
      .catch(() => setBackendHealthy(false))

    simplexApi
      .getExamples()
      .then((list) => setExamples(list))
      .catch(() => {
        // handled via backendHealthy
      })

    const tok = getStoredToken()
    if (!tok) {
      setAuthChecking(false)
      return
    }
    simplexApi
      .me()
      .then((profile) => {
        setUser(profile)
        setShowAuthModal(false)
      })
      .catch(() => {
        setStoredToken(null)
        setUser(null)
      })
      .finally(() => setAuthChecking(false))
  }, [])

  const handleLogout = () => {
    setStoredToken(null)
    setUser(null)
    setSolution(null)
    setStandardForm(null)
    setGraphical(null)
    setCurrentPage('dashboard')
  }

  const handleProblemChange = (next: LPProblemInput) => {
    setProblem(next)
    setError(null)
  }

  const handleTransformOnly = async () => {
    setLoading(true)
    setError(null)
    try {
      const sf = await simplexApi.getStandardForm(problem)
      setStandardForm(sf)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise sous forme standard.')
    } finally {
      setLoading(false)
    }
  }

  const runFullSolve = async (targetProblem: LPProblemInput, nextPage?: AppPage) => {
    setLoading(true)
    setError(null)
    try {
      const [solveRes, graphRes] = await Promise.all([
        simplexApi.solve(targetProblem),
        simplexApi.getGraphical(targetProblem),
      ])
      setSolution(solveRes)
      setStandardForm(solveRes.standard_form)
      setGraphical(graphRes)
      if (nextPage) setCurrentPage(nextPage)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la résolution.')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectExample = (ex: ExampleProblem) => {
    const loaded: LPProblemInput = {
      ...ex.problem,
      epsilon: ex.problem.epsilon ?? 1e-9,
      max_iterations: ex.problem.max_iterations ?? 1000,
      anti_cycling_rule: ex.problem.anti_cycling_rule ?? 'dantzig_bland',
    }
    setProblem(loaded)
    runFullSolve(loaded, 'solver')
  }

  if (authChecking) {
    return (
      <div className="auth-shell">
        <div className="auth-bg-grid" />
        <div style={{ position: 'relative', zIndex: 2, color: '#ffffff', fontSize: 16, fontWeight: 600 }}>
          Chargement de SimplexLab…
        </div>
      </div>
    )
  }

  if (showAuthModal) {
    return (
      <AuthPage
        onAuthenticated={(profile) => {
          setUser(profile)
          setShowAuthModal(false)
        }}
        onContinueAsGuest={() => setShowAuthModal(false)}
      />
    )
  }

  const isTwoVar = problem.objective_coefficients.length === 2

  return (
    <div className="app-layout">
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        hasSolution={solution !== null}
        solutionStatus={solution?.status}
        isTwoVar={isTwoVar}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        user={user}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={handleLogout}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Ouvrir le menu"
            >
              <Menu size={18} />
            </button>
            <div className="topbar-title">{PAGE_TITLES[currentPage]}</div>
          </div>

          <div className="topbar-actions">
            {isTwoVar && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => runFullSolve(problem, 'graphical')}
              >
                <TrendingUp size={15} /> Graphique 2D
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={loading}
              onClick={() => runFullSolve(problem, 'solver')}
            >
              <Calculator size={15} />
              {loading ? 'Calcul…' : 'Résoudre'}
            </button>
          </div>
        </header>

        <WorkflowStepper
          currentPage={currentPage}
          hasStandardForm={standardForm !== null}
          hasSolution={solution !== null}
          isTwoVar={isTwoVar}
          onNavigate={setCurrentPage}
        />

        <main className="content-container">
          {error && currentPage !== 'formulation' && (
            <div className="alert alert-danger">
              <AlertCircle size={18} />
              <div>{error}</div>
            </div>
          )}

          {currentPage === 'dashboard' && (
            <DashboardPage
              problem={problem}
              solution={solution}
              examples={examples}
              backendHealthy={backendHealthy}
              onNavigate={setCurrentPage}
              onSolveNow={() => runFullSolve(problem, 'solver')}
              onSelectExample={handleSelectExample}
            />
          )}

          {currentPage === 'formulation' && (
            <FormulationPage
              problem={problem}
              standardForm={standardForm}
              examples={examples}
              loading={loading}
              error={error}
              onChangeProblem={handleProblemChange}
              onSelectExample={handleSelectExample}
              onTransformOnly={handleTransformOnly}
              onSolve={() => runFullSolve(problem, 'solver')}
              onSolveProblem={(nextProblem) => runFullSolve(nextProblem, 'solver')}
            />
          )}

          {currentPage === 'solver' && (
            <SolverPage
              solution={solution}
              loading={loading}
              isTwoVar={isTwoVar}
              onSolve={() => runFullSolve(problem)}
              onNavigate={setCurrentPage}
            />
          )}

          {currentPage === 'graphical' && (
            <GraphicalPage
              graphical={graphical}
              solution={solution}
              loading={loading}
              theme={theme}
              onComputeGraphical={() => runFullSolve(problem)}
            />
          )}

          {currentPage === 'results' && (
            <ResultsPage
              problem={problem}
              solution={solution}
              loading={loading}
              onSolve={() => runFullSolve(problem)}
            />
          )}

          {currentPage === 'examples' && (
            <ExamplesPage examples={examples} onSelectExample={handleSelectExample} />
          )}

          {currentPage === 'documentation' && <DocumentationPage />}
          {currentPage === 'about' && <AboutPage />}
        </main>
      </div>
      <SupportChatWidget problem={problem} solution={solution} onNavigate={setCurrentPage} />
    </div>
  )
}

export default App

import {
  BarChart3,
  BookOpen,
  Calculator,
  FilePlus2,
  FolderKanban,
  Home,
  Info,
  LayoutDashboard,
  Moon,
  Sun,
  TrendingUp,
} from 'lucide-react'
import type { AppPage, SolverStatus } from '../types/simplex'

interface SidebarProps {
  currentPage: AppPage
  onNavigate: (page: AppPage) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  hasSolution: boolean
  solutionStatus?: SolverStatus
  isTwoVar: boolean
  mobileOpen: boolean
  onCloseMobile: () => void
  onBackToLanding: () => void
}

const NAV_ITEMS: {
  id: AppPage
  label: string
  icon: typeof LayoutDashboard
  section: 'principal' | 'ressources'
}[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard, section: 'principal' },
  { id: 'formulation', label: 'Nouveau problème', icon: FilePlus2, section: 'principal' },
  { id: 'solver', label: 'Solveur du simplexe', icon: Calculator, section: 'principal' },
  { id: 'graphical', label: 'Méthode graphique', icon: TrendingUp, section: 'principal' },
  { id: 'results', label: 'Résultats & Analyse', icon: BarChart3, section: 'principal' },
  { id: 'examples', label: 'Exemples', icon: FolderKanban, section: 'ressources' },
  { id: 'documentation', label: 'Documentation', icon: BookOpen, section: 'ressources' },
  { id: 'about', label: 'À propos', icon: Info, section: 'ressources' },
]

export function Sidebar({
  currentPage,
  onNavigate,
  theme,
  onToggleTheme,
  hasSolution,
  solutionStatus,
  isTwoVar,
  mobileOpen,
  onCloseMobile,
  onBackToLanding,
}: SidebarProps) {
  const handleSelect = (page: AppPage) => {
    onNavigate(page)
    onCloseMobile()
  }

  return (
    <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
      <div className="sidebar-brand">
        <img
          src="/dzss-logo.jpg"
          alt="Logo DZSS"
          style={{
            width: 42,
            height: 42,
            borderRadius: 10,
            objectFit: 'cover',
            border: '1px solid rgba(255,255,255,0.2)',
            flexShrink: 0,
          }}
        />
        <div>
          <div className="brand-title">
            DZSS<span style={{ color: '#2DD4BF' }}> · Simplexe</span>
          </div>
          <div className="brand-subtitle">Optimization Platform</div>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Navigation principale">
        <div className="nav-section-label">Atelier d&apos;optimisation</div>
        {NAV_ITEMS.filter((item) => item.section === 'principal').map((item) => {
          const Icon = item.icon
          const isActive = currentPage === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleSelect(item.id)}
            >
              <Icon size={17} />
              <span>{item.label}</span>
              {item.id === 'graphical' && isTwoVar && (
                <span className="nav-badge">2D</span>
              )}
              {item.id === 'results' && hasSolution && (
                <span className="nav-badge">
                  {solutionStatus === 'optimal'
                    ? 'OPT'
                    : solutionStatus === 'multiple_optimal'
                      ? 'MULT'
                      : solutionStatus === 'infeasible'
                        ? 'INF'
                        : solutionStatus === 'unbounded'
                          ? 'NB'
                          : '!'}
                </span>
              )}
            </button>
          )
        })}

        <div className="nav-section-label" style={{ marginTop: 10 }}>
          Références &amp; Aide
        </div>
        {NAV_ITEMS.filter((item) => item.section === 'ressources').map((item) => {
          const Icon = item.icon
          const isActive = currentPage === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => handleSelect(item.id)}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className="nav-item"
          onClick={() => {
            onCloseMobile()
            onBackToLanding()
          }}
        >
          <Home size={17} />
          <span>Page d&apos;accueil</span>
        </button>

        <button
          type="button"
          className="nav-item"
          onClick={onToggleTheme}
          title="Basculer entre thème clair et thème sombre"
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          <span>{theme === 'light' ? 'Mode sombre' : 'Mode clair'}</span>
        </button>
      </div>
    </aside>
  )
}

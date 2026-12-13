import {
  BarChart3,
  BookOpen,
  Calculator,
  FilePlus2,
  FolderKanban,
  Info,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
  TrendingUp,
  UserCircle2,
} from 'lucide-react'
import type { AppPage, SolverStatus, UserProfile } from '../types/simplex'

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
  user: UserProfile | null
  onOpenAuth: () => void
  onLogout: () => void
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
  user,
  onOpenAuth,
  onLogout,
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
        {user ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              borderRadius: 8,
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
            }}
          >
            <UserCircle2 size={22} color="#38bdf8" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.full_name}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.email}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ width: '100%' }}
            onClick={() => {
              onCloseMobile()
              onOpenAuth()
            }}
          >
            <UserCircle2 size={15} /> Se connecter / Créer un compte
          </button>
        )}

        <button
          type="button"
          className="nav-item"
          onClick={onToggleTheme}
          title="Basculer entre thème clair et thème sombre"
        >
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          <span>{theme === 'light' ? 'Mode sombre' : 'Mode clair'}</span>
        </button>

        {user && (
          <button
            type="button"
            className="nav-item"
            onClick={onLogout}
            style={{ color: '#fca5a5' }}
          >
            <LogOut size={17} />
            <span>Déconnexion</span>
          </button>
        )}
      </div>
    </aside>
  )
}

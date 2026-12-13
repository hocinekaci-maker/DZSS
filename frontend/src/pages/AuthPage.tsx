import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Cpu,
  FileText,
  Grid3X3,
  Lock,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  Triangle,
  User,
  X,
} from 'lucide-react'
import { setStoredToken, simplexApi } from '../services/api'
import type { UserProfile } from '../types/simplex'

interface AuthPageProps {
  onAuthenticated: (user: UserProfile) => void
  onContinueAsGuest?: () => void
}

function CrystalLogoSVG({
  className = '',
  showReflection = false,
}: {
  className?: string
  showReflection?: boolean
}) {
  return (
    <svg viewBox="0 0 220 240" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="crystalGlass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#10b981" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="crystalEdge" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="50%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
        <filter id="neonGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <g filter="url(#neonGlow)">
        <polygon
          points="118,18 148,58 178,42 142,158 118,132 94,165 62,135 42,188 82,42 108,65"
          fill="url(#crystalGlass)"
          stroke="url(#crystalEdge)"
          strokeWidth="1.5"
          opacity="0.6"
        />
        <polygon
          points="110,25 140,65 170,48 134,165 110,138 86,172 54,142 34,195 74,48 100,72"
          fill="url(#crystalGlass)"
          stroke="url(#crystalEdge)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polyline
          points="74,48 86,172 110,95 134,165 170,48"
          stroke="#a5f3fc"
          strokeWidth="1.2"
          strokeOpacity="0.7"
        />
        <line x1="110" y1="25" x2="110" y2="138" stroke="#6ee7b7" strokeWidth="1.2" strokeOpacity="0.7" />
        <g stroke="#ef4444" strokeWidth="5.5" strokeLinecap="round">
          <line x1="108" y1="68" x2="108" y2="146" />
          <path d="M 80 76 Q 108 104 136 76" fill="none" />
          <path d="M 80 138 Q 108 110 136 138" fill="none" />
        </g>
      </g>

      {showReflection && (
        <g transform="translate(0, 395) scale(1, -0.45)" opacity="0.22">
          <polygon
            points="110,25 140,65 170,48 134,165 110,138 86,172 54,142 34,195 74,48 100,72"
            fill="url(#crystalGlass)"
            stroke="#34d399"
            strokeWidth="2"
          />
        </g>
      )}
    </svg>
  )
}

export function AuthPage({ onAuthenticated, onContinueAsGuest }: AuthPageProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lang, setLang] = useState<'FR' | 'EN'>('FR')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res =
        mode === 'register'
          ? await simplexApi.register(fullName, email, password)
          : await simplexApi.login(email, password)
      setStoredToken(res.access_token)
      onAuthenticated(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la connexion.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-shell dzss-auth-shell">
      <div className="dzss-aurora-center" aria-hidden="true" />
      {/* 3D Perspective Floor Grid + Golden Simplex Nodes */}
      <svg
        className="dzss-perspective-bg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0" />
            <stop offset="45%" stopColor="#2DD4BF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.24" />
          </linearGradient>
          <filter id="goldGlow">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Perspective grid lines */}
        <g stroke="url(#floorFade)" strokeWidth="1">
          <line x1="720" y1="360" x2="-200" y2="900" />
          <line x1="720" y1="360" x2="100" y2="900" />
          <line x1="720" y1="360" x2="360" y2="900" />
          <line x1="720" y1="360" x2="580" y2="900" />
          <line x1="720" y1="360" x2="720" y2="900" />
          <line x1="720" y1="360" x2="860" y2="900" />
          <line x1="720" y1="360" x2="1080" y2="900" />
          <line x1="720" y1="360" x2="1340" y2="900" />
          <line x1="720" y1="360" x2="1640" y2="900" />
          <line x1="120" y1="520" x2="1320" y2="520" />
          <line x1="60" y1="590" x2="1380" y2="590" />
          <line x1="0" y1="670" x2="1440" y2="670" />
          <line x1="0" y1="765" x2="1440" y2="765" />
          <line x1="0" y1="865" x2="1440" y2="865" />
        </g>
        {/* Golden simplex graph edges */}
        <g stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1.4" filter="url(#goldGlow)">
          <line x1="420" y1="620" x2="590" y2="565" />
          <line x1="590" y1="565" x2="735" y2="635" />
          <line x1="735" y1="635" x2="885" y2="580" />
          <line x1="885" y1="580" x2="1040" y2="650" />
          <line x1="520" y1="720" x2="735" y2="635" />
          <line x1="735" y1="635" x2="910" y2="745" />
        </g>
        {/* Glowing golden vertices */}
        <g fill="#FDE68A" filter="url(#goldGlow)">
          <circle cx="420" cy="620" r="4" />
          <circle cx="590" cy="565" r="4.5" />
          <circle cx="735" cy="635" r="5" />
          <circle cx="885" cy="580" r="4.5" />
          <circle cx="1040" cy="650" r="4" />
          <circle cx="520" cy="720" r="3.5" />
          <circle cx="910" cy="745" r="4" />
        </g>
      </svg>

      {/* Top Navigation Bar */}
      <header className="dzss-topbar">
        <div className="dzss-topbar-brand">
          <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true" style={{ flexShrink: 0, filter: 'drop-shadow(0 0 8px rgba(45,212,191,0.5))' }}>
            <polygon points="22,3 38,12 38,32 22,41 6,32 6,12" fill="rgba(45,212,191,0.12)" stroke="#5EEAD4" strokeWidth="1.2" />
            <polygon points="22,6 28,15 35,11 31,27 22,36 13,30 9,18 16,13" fill="rgba(56,189,248,0.28)" stroke="#E0F2FE" strokeWidth="1.3" />
            <g stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" fill="none">
              <line x1="22" y1="14" x2="22" y2="28" />
              <path d="M 16,15 Q 22,20 28,15" />
              <path d="M 16,27 Q 22,22 28,27" />
            </g>
          </svg>
          <div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: 19,
                letterSpacing: '0.03em',
                background: 'linear-gradient(90deg, #FFFFFF 0%, #7DD3FC 50%, #34D399 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
                lineHeight: 1.05,
              }}
            >
              DZSS
            </div>
            <div style={{ fontSize: 9.5, letterSpacing: '0.14em', color: '#94A3B8', textTransform: 'uppercase' }}>
              Simplex Solver
            </div>
          </div>
        </div>

        <nav className="dzss-topbar-links" aria-label="Aperçu plateforme">
          {(lang === 'FR'
            ? ['Solveur', 'Visualisation 2D', 'Matrices & Pivots', 'Documentation', 'Espace Académique']
            : ['Solver', '2D Visualization', 'Matrices & Pivots', 'Documentation', 'Academic Space']
          ).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode('login')}
              style={{ background: 'none', border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', padding: 0 }}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="dzss-topbar-right">
          <div className="dzss-lang-switch">
            <button
              type="button"
              className={lang === 'FR' ? 'active' : ''}
              onClick={() => setLang('FR')}
            >
              FR
            </button>
            <span style={{ opacity: 0.35 }}>|</span>
            <button
              type="button"
              className={lang === 'EN' ? 'active' : ''}
              onClick={() => setLang('EN')}
            >
              EN
            </button>
          </div>
          <a
            href="https://www.ummto.dz/"
            target="_blank"
            rel="noopener noreferrer"
            className="dzss-univ-btn dzss-desktop-only"
            style={{ textDecoration: 'none' }}
          >
            {lang === 'FR' ? 'Accès Université [DZ]' : 'University Access [DZ]'} <ArrowUpRight size={13} />
          </a>
          <button
            type="button"
            className="dzss-hamburger-btn"
            aria-label={mobileNavOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setMobileNavOpen((v) => !v)}
          >
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="dzss-mobile-menu">
          {(lang === 'FR'
            ? ['Solveur', 'Visualisation 2D', 'Matrices & Pivots', 'Documentation', 'Espace Académique']
            : ['Solver', '2D Visualization', 'Matrices & Pivots', 'Documentation', 'Academic Space']
          ).map((item) => (
            <button
              key={item}
              type="button"
              className="dzss-mobile-menu-item"
              onClick={() => {
                setMode('login')
                setMobileNavOpen(false)
              }}
            >
              {item}
            </button>
          ))}
          <a
            href="https://www.ummto.dz/"
            target="_blank"
            rel="noopener noreferrer"
            className="dzss-univ-btn"
            style={{ textDecoration: 'none', justifyContent: 'center', marginTop: 6 }}
          >
            {lang === 'FR' ? 'Accès Université [DZ]' : 'University Access [DZ]'} <ArrowUpRight size={13} />
          </a>
        </div>
      )}

      {/* Main 3-Column Hero + Crystal Polytope + Auth Card */}
      <div className="dzss-auth-main">
        {/* Left Hero */}
        <div className="dzss-hero-col">
          <div className="dzss-pill-badge">
            <Sparkles size={13} color="#2DD4BF" />
            <span>
              {lang === 'FR'
                ? "Plateforme Académique d'Optimisation — DZSS v2.0"
                : 'Academic Optimization Platform — DZSS v2.0'}
            </span>
          </div>

          <h1 className="dzss-hero-title">DZSS</h1>
          <div className="dzss-hero-subtitle">Simplex Solver Platform</div>

          <p className="dzss-hero-desc">
            {lang === 'FR' ? (
              <>
                Comprendre, Visualiser et Maîtriser la Méthode du Simplexe. Formulez jusqu&apos;à{' '}
                <strong>1000+ variables</strong>, importez vos données et analysez chaque étape pas-à-pas.
              </>
            ) : (
              <>
                Understand, Visualize, and Master the Simplex Method. Formulate up to{' '}
                <strong>1000+ variables</strong>, import your data, and analyze every step.
              </>
            )}
          </p>

          <div className="dzss-feature-pills">
            <span className="dzss-feat-pill">
              <Cpu size={13} color="#38BDF8" /> Moteur 2 Phases (Python)
            </span>
            <span className="dzss-feat-pill">
              <Grid3X3 size={13} color="#2DD4BF" /> Matrices &amp; Pivotement
            </span>
            <span className="dzss-feat-pill">
              <Triangle size={13} color="#A78BFA" /> {lang === 'FR' ? 'Polygone 2D Interactif' : 'Interactive 2D Polygon'}
            </span>
            <span className="dzss-feat-pill">
              <FileText size={13} color="#FBBF24" /> Rapport PDF (FR / EN)
            </span>
          </div>

          {/* Bottom-left Feasible Region Preview Card */}
          <div className="dzss-preview-card">
            <svg viewBox="0 0 90 90" width="76" height="76" aria-hidden="true" style={{ flexShrink: 0 }}>
              <polygon
                points="45,8 78,27 78,63 45,82 12,63 12,27"
                fill="rgba(45,212,191,0.12)"
                stroke="#2DD4BF"
                strokeWidth="1.5"
              />
              <polyline points="45,8 45,82" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
              <polyline points="12,27 78,63" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
              <polyline points="78,27 12,63" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
              <polyline points="12,63 45,27 78,27" fill="none" stroke="#FBBF24" strokeWidth="2.2" />
              <circle cx="45" cy="8" r="3" fill="#2DD4BF" />
              <circle cx="78" cy="27" r="3.5" fill="#FBBF24" />
              <circle cx="12" cy="63" r="2.5" fill="#fff" />
            </svg>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span className="dzss-region-pill">Région Réalisable</span>
              <div className="math-mono" style={{ fontSize: 13.5, fontWeight: 700, color: '#F8FAFC', marginTop: 6 }}>
                S₀ → S₁ → S₂ → <span style={{ color: '#34D399' }}>Optimal (Z* = 14 820)</span>
              </div>
              <div className="dzss-progress-bar">
                <div className="dzss-progress-fill" />
              </div>
              <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 6 }}>
                Pivot #3 · Variables: 1000+ · Contraintes: 500+
              </div>
            </div>
          </div>
        </div>

        {/* Center Crystal Polytope Emblem */}
        <div className="dzss-center-emblem" aria-hidden="true">
          <CrystalLogoSVG className="dzss-crystal-svg" showReflection={true} />
        </div>

        {/* Right Auth Card */}
        <div className="auth-card dzss-auth-card">
          <div className="segmented" style={{ width: '100%', marginBottom: 20 }}>
            <button
              type="button"
              className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('register')
                setError(null)
              }}
            >
              Créer un compte
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login')
                setError(null)
              }}
            >
              Se connecter
            </button>
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: 21, color: '#F8FAFC' }}>
            {mode === 'register' ? 'Rejoindre SimplexLab DZSS' : 'Connexion à votre espace'}
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#94A3B8' }}>
            {mode === 'register'
              ? 'Créez votre compte étudiant ou enseignant pour accéder au solveur.'
              : 'Connectez-vous pour retrouver l’atelier d’optimisation linéaire.'}
          </p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6, color: '#CBD5E1' }}>
                  Nom complet
                </label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    color="#64748B"
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    className="input"
                    style={{ width: '100%', paddingLeft: 38, height: 42 }}
                    placeholder="Ex: Ahmed Benali"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6, color: '#CBD5E1' }}>
                Adresse e-mail
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  color="#64748B"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="email"
                  required
                  className="input"
                  style={{ width: '100%', paddingLeft: 38, height: 42 }}
                  placeholder="etudiant@universite.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6, color: '#CBD5E1' }}>
                Mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  color="#64748B"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input"
                  style={{ width: '100%', paddingLeft: 38, height: 42 }}
                  placeholder="Minimum 6 caractères"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn dzss-cta-btn"
              disabled={loading}
              style={{ height: 46, marginTop: 4, fontSize: 15, fontWeight: 700 }}
            >
              {loading
                ? 'Traitement…'
                : mode === 'register'
                  ? 'Créer mon compte et accéder au solveur'
                  : 'Se connecter au solveur'}
              <ArrowRight size={17} />
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: 14, fontSize: 12.5, color: '#94A3B8' }}>
            {mode === 'register' ? 'Déjà inscrit ? ' : 'Pas encore de compte ? '}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'register' ? 'login' : 'register')
                setError(null)
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#38BDF8',
                cursor: 'pointer',
                fontWeight: 600,
                padding: 0,
              }}
            >
              {mode === 'register' ? 'Se connecter' : 'Créer un compte'}
            </button>
          </div>

          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              fontSize: 12,
              color: '#94A3B8',
            }}
          >
            {onContinueAsGuest && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={onContinueAsGuest}
              >
                ← Continuer sans compte (Accès libre)
              </button>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={15} color="#2DD4BF" />
              <span>Connexion sécurisée via ENT Universitaire</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

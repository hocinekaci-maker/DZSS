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
  ShieldCheck,
  Sparkles,
  Triangle,
  User,
} from 'lucide-react'
import { setStoredToken, simplexApi } from '../services/api'
import type { UserProfile } from '../types/simplex'

interface AuthPageProps {
  onAuthenticated: (user: UserProfile) => void
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lang, setLang] = useState<'FR' | 'EN'>('FR')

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
          <img
            src="/dzss-logo.jpg"
            alt="Logo DZSS"
            style={{
              width: 36,
              height: 36,
              borderRadius: 9,
              objectFit: 'cover',
              border: '1px solid rgba(45,212,191,0.4)',
            }}
          />
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16, letterSpacing: '0.02em', color: '#fff' }}>
              DZSS
            </div>
            <div style={{ fontSize: 9.5, letterSpacing: '0.12em', color: '#94A3B8', textTransform: 'uppercase' }}>
              Simplex Solver
            </div>
          </div>
        </div>

        <nav className="dzss-topbar-links" aria-label="Aperçu plateforme">
          <span>Solveur</span>
          <span>Visualisation 3D</span>
          <span>Matrices &amp; Pivots</span>
          <span>Documentation</span>
          <span>Espace Académique</span>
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
          <button
            type="button"
            className="dzss-univ-btn"
            onClick={() => setMode('login')}
          >
            Accès Université [DZ] <ArrowUpRight size={13} />
          </button>
        </div>
      </header>

      {/* Main 3-Column Hero + Crystal Polytope + Auth Card */}
      <div className="dzss-auth-main">
        {/* Left Hero */}
        <div className="dzss-hero-col">
          <div className="dzss-pill-badge">
            <Sparkles size={13} color="#2DD4BF" />
            <span>Plateforme Académique d&apos;Optimisation — DZSS v2.0</span>
          </div>

          <h1 className="dzss-hero-title">DZSS</h1>
          <div className="dzss-hero-subtitle">Simplex Solver Platform</div>

          <p className="dzss-hero-desc">
            Comprendre, Visualiser et Maîtriser la Méthode du Simplexe. Formulez jusqu&apos;à{' '}
            <strong>1000+ variables</strong>, importez vos données et analysez chaque étape pas-à-pas.
          </p>

          <div className="dzss-feature-pills">
            <span className="dzss-feat-pill">
              <Cpu size={13} color="#38BDF8" /> Moteur 2 Phases (Python)
            </span>
            <span className="dzss-feat-pill">
              <Grid3X3 size={13} color="#2DD4BF" /> Matrices &amp; Pivotement
            </span>
            <span className="dzss-feat-pill">
              <Triangle size={13} color="#A78BFA" /> Polytope 3D Interactif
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
          <svg viewBox="0 0 280 300" className="dzss-crystal-svg">
            <defs>
              <linearGradient id="dzssCrystalOuter" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
                <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.45" />
                <stop offset="70%" stopColor="#2DD4BF" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#818CF8" stopOpacity="0.78" />
              </linearGradient>
              <linearGradient id="dzssCrystalInner" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#7FF0DE" stopOpacity="0.35" />
                <stop offset="50%" stopColor="#0F172A" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="dzssBevel" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.85" />
              </linearGradient>
              <filter id="dzssGlow">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="yazGlow">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Golden simplex network rays */}
            <g stroke="#FBBF24" strokeOpacity="0.55" strokeWidth="1.3">
              <line x1="15" y1="205" x2="95" y2="175" />
              <line x1="95" y1="175" x2="175" y2="195" />
              <line x1="175" y1="195" x2="262" y2="220" />
              <line x1="55" y1="242" x2="140" y2="225" />
              <line x1="140" y1="225" x2="225" y2="245" />
            </g>

            {/* Back 3D glass depth layer */}
            <polygon
              points="152,22 184,84 228,62 204,168 152,226 96,194 64,116 112,80"
              fill="url(#dzssCrystalInner)"
              stroke="rgba(125,211,252,0.45)"
              strokeWidth="1.2"
            />

            {/* Main 3D glass crystal */}
            <polygon
              points="144,28 176,90 220,68 196,174 144,230 88,198 56,120 104,84"
              fill="url(#dzssCrystalOuter)"
              stroke="url(#dzssBevel)"
              strokeWidth="2.4"
              filter="url(#dzssGlow)"
            />

            {/* Internal crystal facets & specular highlights */}
            <g stroke="rgba(255,255,255,0.48)" strokeWidth="1.1" fill="none">
              <polyline points="144,28 144,230" />
              <polyline points="56,120 144,142 220,68" />
              <polyline points="88,198 144,142 196,174" />
              <polyline points="104,84 144,142 176,90" />
            </g>

            {/* Specular white edge highlights */}
            <polyline
              points="144,28 104,84 56,120"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeOpacity="0.85"
              strokeLinecap="round"
            />
            <circle cx="144" cy="28" r="4.5" fill="#FFFFFF" filter="url(#dzssGlow)" />

            {/* Amazigh Yaz symbol in glowing crimson */}
            <g stroke="#EF4444" strokeWidth="6" strokeLinecap="round" fill="none" filter="url(#yazGlow)">
              <line x1="142" y1="88" x2="142" y2="164" />
              <path d="M 110,92 Q 142,118 174,92" />
              <path d="M 110,160 Q 142,134 174,160" />
            </g>
            {/* Subtle highlight inside Yaz */}
            <g stroke="#FCA5A5" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.7">
              <line x1="141" y1="90" x2="141" y2="162" />
            </g>

            {/* Glowing golden vertices */}
            <circle cx="15" cy="205" r="3.5" fill="#FDE68A" />
            <circle cx="262" cy="220" r="3.5" fill="#FDE68A" />
            <circle cx="144" cy="230" r="4" fill="#7FF0DE" />
          </svg>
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
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 12,
              color: '#94A3B8',
            }}
          >
            <ShieldCheck size={15} color="#2DD4BF" />
            <span>Connexion sécurisée via ENT Universitaire</span>
          </div>
        </div>
      </div>
    </div>
  )
}

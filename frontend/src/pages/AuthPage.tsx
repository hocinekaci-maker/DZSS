import { useState, type FormEvent } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Lock, Mail, Sigma, User } from 'lucide-react'
import { setStoredToken, simplexApi } from '../services/api'
import type { UserProfile } from '../types/simplex'

interface AuthPageProps {
  onAuthenticated: (user: UserProfile) => void
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
    <div className="auth-shell">
      <div className="auth-bg-grid" />
      <div className="auth-container">
        <div className="auth-hero">
          <div className="brand-icon" style={{ width: 52, height: 52, borderRadius: 14, marginBottom: 20 }}>
            <Sigma size={28} />
          </div>
          <span className="badge badge-info" style={{ marginBottom: 14 }}>
            Plateforme Académique de Recherche Opérationnelle
          </span>
          <h1 style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.2, margin: '0 0 14px', color: '#ffffff' }}>
            SimplexLab
          </h1>
          <p style={{ fontSize: 16, color: '#cbd5e1', lineHeight: 1.65, margin: '0 0 24px' }}>
            Comprendre, Visualiser et Maîtriser la Méthode du Simplexe. Créez votre espace personnel
            pour formuler jusqu&apos;à 1000 variables, importer vos données et exporter chaque étape en PDF (FR / EN).
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              'Moteur Simplexe en deux phases codé from scratch en Python',
              'Importation automatique CSV / JSON / Excel pour grands modèles',
              'Export PDF bilingue (Français & Anglais) de chaque étape',
              'Mode apprentissage interactif et solveur graphique 2D exact',
            ].map((feat) => (
              <div key={feat} style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e2e8f0', fontSize: 14 }}>
                <CheckCircle2 size={17} color="#38bdf8" style={{ flexShrink: 0 }} />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-card">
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

          <h2 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>
            {mode === 'register' ? 'Bienvenue sur SimplexLab' : 'Connexion à votre compte'}
          </h2>
          <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
            {mode === 'register'
              ? 'Créez votre compte étudiant ou enseignant pour accéder au solveur.'
              : 'Entrez vos identifiants pour accéder à votre espace de résolution.'}
          </p>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <AlertCircle size={17} />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                  Nom complet
                </label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    className="input"
                    style={{ width: '100%', paddingLeft: 36 }}
                    placeholder="Ex: Ahmed Benali"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                Adresse e-mail
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  type="email"
                  required
                  className="input"
                  style={{ width: '100%', paddingLeft: 36 }}
                  placeholder="etudiant@universite.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                Mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input"
                  style={{ width: '100%', paddingLeft: 36 }}
                  placeholder="Minimum 6 caractères"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', padding: '11px 16px', marginTop: 6, fontSize: 14.5 }}
            >
              {loading
                ? 'Traitement…'
                : mode === 'register'
                  ? 'Créer mon compte et accéder au solveur'
                  : 'Se connecter au solveur'}
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

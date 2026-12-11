import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Send, Sparkles, X } from 'lucide-react'
import type { AppPage, LPProblemInput, SimplexResultResponse } from '../types/simplex'
import { fmtNum } from '../utils/format'

interface SupportChatWidgetProps {
  problem: LPProblemInput
  solution: SimplexResultResponse | null
  onNavigate: (page: AppPage) => void
}

interface ChatMessage {
  id: number
  sender: 'assistant' | 'user'
  text: string
  actionLabel?: string
  actionPage?: AppPage
}

const QUICK_QUESTIONS = [
  'Comment saisir ou importer un problème ?',
  'Explique mon résultat actuel',
  'Comment fonctionne le simplexe en 2 phases ?',
  'Comment télécharger le rapport PDF ?',
]

function generateReply(
  rawQuery: string,
  problem: LPProblemInput,
  solution: SimplexResultResponse | null,
): Omit<ChatMessage, 'id' | 'sender'> {
  const q = rawQuery.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

  if (q.includes('resultat') || q.includes('solution') || q.includes('z*') || q.includes('optimal') || q.includes('actuel')) {
    if (!solution) {
      return {
        text: `Votre modèle actuel comporte ${problem.objective_coefficients.length} variable(s) et ${problem.constraints.length} contrainte(s), mais il n'a pas encore été résolu. Cliquez sur « Résoudre » dans la barre supérieure pour lancer le simplexe.`,
        actionLabel: 'Aller au Solveur',
        actionPage: 'solver',
      }
    }
    const zText =
      solution.optimal_objective_value !== null
        ? `Z* = ${fmtNum(solution.optimal_objective_value)}`
        : 'non définie'
    return {
      text: `Statut : ${solution.status_label_fr}. Valeur optimale : ${zText}, obtenue en ${solution.total_iterations} itération(s) (Phase 1 : ${solution.phase1_iterations}, Phase 2 : ${solution.phase2_iterations}). Vous pouvez consulter le détail des variables et contraintes saturées dans « Résultats & Analyse ».`,
      actionLabel: 'Voir Résultats & Analyse',
      actionPage: 'results',
    }
  }

  if (q.includes('saisir') || q.includes('importer') || q.includes('csv') || q.includes('texte') || q.includes('1000')) {
    return {
      text: "Dans « Nouveau problème », vous avez 3 façons rapides : 1) L'Assistant Texte → Simplexe (collez des équations ou un énoncé en français/anglais), 2) L'import CSV / JSON / Excel (jusqu'à 1000 variables), ou 3) La saisie manuelle / générateur automatique.",
      actionLabel: 'Ouvrir Nouveau problème',
      actionPage: 'formulation',
    }
  }

  if (q.includes('pdf') || q.includes('telecharger') || q.includes('rapport') || q.includes('export')) {
    return {
      text: 'Une fois le problème résolu, rendez-vous dans « Résultats & Analyse » et cliquez sur « Rapport PDF (FR) » ou « Report PDF (EN) ». Le PDF complet contient la formulation P₀, la forme standard P₁, tous les tableaux du simplexe et la solution optimale.',
      actionLabel: 'Aller aux Résultats',
      actionPage: 'results',
    }
  }

  if (q.includes('phase') || q.includes('simplexe') || q.includes('pivot') || q.includes('standard')) {
    return {
      text: 'DZSS utilise la méthode du Simplexe en 2 phases : la Phase 1 minimise la somme des variables artificielles pour trouver une base réalisable de départ ; la Phase 2 optimise ensuite votre fonction objectif réelle Z jusqu’à ce que tous les coûts réduits soient ≥ 0.',
      actionLabel: 'Voir la Documentation',
      actionPage: 'documentation',
    }
  }

  if (q.includes('graph') || q.includes('2d') || q.includes('polygone')) {
    return {
      text: 'Lorsque votre problème possède exactement 2 variables de décision, l’onglet « Méthode graphique » trace automatiquement les demi-plans, le polygone réalisable et la droite d’iso-valeur Z.',
      actionLabel: 'Ouvrir Méthode graphique',
      actionPage: 'graphical',
    }
  }

  if (
    q.includes('100') ||
    q.includes('1000') ||
    q.includes('variable') ||
    q.includes('contrainte') ||
    q.includes('limite') ||
    q.includes('possible') ||
    q.includes('capacite') ||
    q.includes('grand')
  ) {
    return {
      text: "Oui, tout à fait ! DZSS supporte jusqu'à 1000 variables de décision (ex. 100 variables × 50 contraintes). Pour éviter la saisie manuelle, utilisez l'Assistant Texte → Simplexe (même pour des énoncés paramétriques), l'import CSV/JSON/Excel, ou le générateur automatique (N=100…).",
      actionLabel: 'Ouvrir Nouveau problème',
      actionPage: 'formulation',
    }
  }

  if (q.includes('jury') || q.includes('present') || q.includes('soutenance') || q.includes('expliqu')) {
    return {
      text: "Pour votre présentation devant le jury : 1) Montrez la saisie (texte libre, CSV ou 100 variables), 2) Expliquez la mise sous forme standard (P₀ → P₁), 3) Parcourez les tableaux du simplexe avec les boutons « Pourquoi ? » et le mode apprentissage, 4) Terminez par le graphique 2D et le rapport PDF complet (FR/EN).",
      actionLabel: 'Voir le Tableau de bord',
      actionPage: 'dashboard',
    }
  }

  if (q.includes('infaisable') || q.includes('non borne') || q.includes('degenere') || q.includes('bland') || q.includes('cycl')) {
    return {
      text: "Si un problème est infaisable, la Phase 1 s'arrête avec z_aux > 0 (aucune solution ne respecte toutes les contraintes). S'il est non borné, une variable entrante peut croître à l'infini sans ratio positif. La règle de Bland empêche le cyclage en cas de dégénérescence.",
      actionLabel: 'Voir la Documentation',
      actionPage: 'documentation',
    }
  }

  if (q.includes('histoire') || q.includes('dantzig') || q.includes('video') || q.includes('origine')) {
    return {
      text: 'Vous pouvez regarder la vidéo sur l’histoire de la méthode du Simplexe (George Dantzig 1947, Kantorovitch, Klee-Minty, Karmarkar) directement dans la page Documentation.',
      actionLabel: 'Voir la Vidéo & Documentation',
      actionPage: 'documentation',
    }
  }

  if (q.includes('bonjour') || q.includes('salut') || q.includes('hello') || q.includes('merci')) {
    return {
      text: 'Bonjour ! Je suis le chargé de communication de DZSS. Je peux vous guider pour formuler un problème, comprendre les tableaux du simplexe, analyser votre solution ou exporter votre rapport PDF.',
    }
  }

  return {
    text: `Je suis là pour vous accompagner sur DZSS ! Votre modèle actif a ${problem.objective_coefficients.length} variable(s) et ${problem.constraints.length} contrainte(s). Posez-moi une question sur la saisie, l'import CSV/texte, les 2 phases du simplexe, le graphique 2D ou l'export PDF.`,
  }
}

export function SupportChatWidget({ problem, solution, onNavigate }: SupportChatWidgetProps) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: 'assistant',
      text: 'Bonjour ! Je suis votre chargé de communication DZSS. Comment puis-je vous aider aujourd’hui ?',
    },
  ])
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const sendQuery = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    const userMsg: ChatMessage = { id: Date.now(), sender: 'user', text: trimmed }
    const reply = generateReply(trimmed, problem, solution)
    const botMsg: ChatMessage = {
      id: Date.now() + 1,
      sender: 'assistant',
      ...reply,
    }
    setMessages((prev) => [...prev, userMsg, botMsg])
    setInput('')
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    sendQuery(input)
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Assistant DZSS"
          style={{
            position: 'fixed',
            right: 22,
            bottom: 84,
            width: 360,
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: '72vh',
            zIndex: 60,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 18,
            background: 'rgba(10, 22, 38, 0.94)',
            border: '1px solid rgba(45, 212, 191, 0.35)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(18px)',
            overflow: 'hidden',
            color: '#EAF0FF',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '12px 16px',
              background: 'linear-gradient(90deg, rgba(45, 212, 191, 0.22), rgba(124, 92, 255, 0.22))',
              borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Sparkles size={17} color="#2DD4BF" />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Chargé de communication DZSS</div>
                <div style={{ fontSize: 11, color: '#94A3B8' }}>En ligne · Aide &amp; Orientation</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le chat"
              style={{
                background: 'none',
                border: 'none',
                color: '#CBD5E1',
                cursor: 'pointer',
                padding: 4,
              }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '9px 12px',
                  borderRadius: 12,
                  fontSize: 13,
                  lineHeight: 1.5,
                  background:
                    m.sender === 'user'
                      ? 'linear-gradient(90deg, #2DD4BF, #38BDF8)'
                      : 'rgba(255, 255, 255, 0.08)',
                  color: m.sender === 'user' ? '#06101F' : '#EAF0FF',
                  fontWeight: m.sender === 'user' ? 600 : 400,
                }}
              >
                <div>{m.text}</div>
                {m.actionLabel && m.actionPage && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(m.actionPage!)
                      setOpen(false)
                    }}
                    style={{
                      marginTop: 8,
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1px solid rgba(45, 212, 191, 0.45)',
                      background: 'rgba(45, 212, 191, 0.16)',
                      color: '#7FF0DE',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {m.actionLabel} →
                  </button>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Quick suggestions */}
          <div
            style={{
              padding: '6px 12px',
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuery(q)}
                style={{
                  flexShrink: 0,
                  padding: '4px 9px',
                  borderRadius: 999,
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  background: 'rgba(255, 255, 255, 0.06)',
                  color: '#CBD5E1',
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            style={{
              padding: 10,
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              type="text"
              className="input"
              style={{ flex: 1, height: 38, fontSize: 13 }}
              placeholder="Posez votre question…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ height: 38, padding: '0 12px' }}
              aria-label="Envoyer"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Ouvrir le chat DZSS"
        style={{
          position: 'fixed',
          right: 22,
          bottom: 22,
          zIndex: 60,
          height: 50,
          padding: '0 18px',
          borderRadius: 999,
          border: 'none',
          background: 'linear-gradient(90deg, #2DD4BF, #7C5CFF)',
          color: '#06101F',
          fontWeight: 700,
          fontSize: 13.5,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          cursor: 'pointer',
          boxShadow: '0 10px 28px rgba(45, 212, 191, 0.35)',
        }}
      >
        <MessageCircle size={18} />
        <span>{open ? 'Fermer' : 'Assistant DZSS'}</span>
      </button>
    </>
  )
}

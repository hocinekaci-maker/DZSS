import { Check, ChevronRight } from 'lucide-react'
import type { AppPage } from '../types/simplex'

interface WorkflowStepperProps {
  currentPage: AppPage
  hasStandardForm: boolean
  hasSolution: boolean
  isTwoVar: boolean
  onNavigate: (page: AppPage) => void
}

export function WorkflowStepper({
  currentPage,
  hasStandardForm,
  hasSolution,
  isTwoVar,
  onNavigate,
}: WorkflowStepperProps) {
  const steps: {
    id: AppPage
    num: number
    label: string
    done: boolean
  }[] = [
    {
      id: 'formulation',
      num: 1,
      label: 'Formuler le problème (P₀)',
      done: hasStandardForm || hasSolution,
    },
    {
      id: 'solver',
      num: 2,
      label: 'Résolution pas à pas (P₁ → Simplexe)',
      done: hasSolution,
    },
    ...(isTwoVar
      ? [
          {
            id: 'graphical' as AppPage,
            num: 3,
            label: 'Méthode graphique 2D',
            done: hasSolution,
          },
        ]
      : []),
    {
      id: 'results',
      num: isTwoVar ? 4 : 3,
      label: 'Résultat final & Interprétation',
      done: hasSolution,
    },
  ]

  return (
    <div className="stepper-bar" aria-label="Étapes de résolution">
      <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginRight: 4 }}>
        Étapes :
      </span>
      {steps.map((s, idx) => {
        const isActive = currentPage === s.id
        const cls = ['stepper-item', isActive ? 'active' : s.done ? 'done' : '']
          .filter(Boolean)
          .join(' ')
        return (
          <div key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className={cls} onClick={() => onNavigate(s.id)}>
              <span className="stepper-num">
                {s.done && !isActive ? <Check size={12} /> : s.num}
              </span>
              <span>{s.label}</span>
            </button>
            {idx < steps.length - 1 && <ChevronRight size={14} className="stepper-sep" />}
          </div>
        )
      })}
    </div>
  )
}

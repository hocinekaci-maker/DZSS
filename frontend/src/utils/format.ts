import type { SolverStatus } from '../types/simplex'

export function fmtNum(val: number | null | undefined, digits = 4): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—'
  const clean = Math.abs(val) < 1e-11 ? 0 : val
  if (Math.abs(clean - Math.round(clean)) < 1e-9) {
    return String(Math.round(clean))
  }
  return Number(clean.toFixed(digits)).toString()
}

export function fmtLinearExpr(coeffs: number[], names: string[]): string {
  const parts: string[] = []
  coeffs.forEach((raw, idx) => {
    const c = Math.abs(raw) < 1e-12 ? 0 : raw
    if (c === 0) return
    const absC = Math.abs(c)
    const coefTxt = Math.abs(absC - 1) < 1e-9 ? '' : fmtNum(absC)
    const varName = names[idx] ?? `x${idx + 1}`
    if (parts.length === 0) {
      parts.push(`${c < 0 ? '-' : ''}${coefTxt}${varName}`)
    } else {
      parts.push(`${c < 0 ? ' - ' : ' + '}${coefTxt}${varName}`)
    }
  })
  return parts.length > 0 ? parts.join('') : '0'
}

export function getStatusBadgeClass(status: SolverStatus | string): string {
  switch (status) {
    case 'optimal':
      return 'badge badge-success'
    case 'multiple_optimal':
      return 'badge badge-info'
    case 'unbounded':
    case 'iteration_limit':
      return 'badge badge-warning'
    case 'infeasible':
    case 'numerical_error':
      return 'badge badge-danger'
    default:
      return 'badge badge-info'
  }
}

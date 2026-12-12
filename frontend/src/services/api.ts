import type {
  AuthResponse,
  ExampleProblem,
  GraphicalResponse,
  LPProblemInput,
  ParseTextResponse,
  SimplexResultResponse,
  StandardFormResponse,
  UserProfile,
} from '../types/simplex'

const DEFAULT_REMOTE_API = 'https://simplexlab.onrender.com'
const _host = typeof window !== 'undefined' ? window.location.hostname : ''
const _isLocalOrRender =
  _host === 'localhost' || _host === '127.0.0.1' || _host.endsWith('.onrender.com')
const API_BASE = import.meta.env.VITE_API_URL ?? (_isLocalOrRender ? '' : DEFAULT_REMOTE_API)
const TOKEN_KEY = 'simplexlab_token'

export function getStoredToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token)
  } else {
    window.localStorage.removeItem(TOKEN_KEY)
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getStoredToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let message = `Erreur HTTP ${response.status}`
    try {
      const errData = await response.json()
      if (typeof errData?.detail === 'string') {
        message = errData.detail
      } else if (Array.isArray(errData?.detail)) {
        message = errData.detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join(' | ')
      }
    } catch {
      // keep default HTTP error message
    }
    throw new Error(message)
  }

  return response.json() as Promise<T>
}

export const simplexApi = {
  health(): Promise<{ status: string; service: string }> {
    return requestJson('/api/health')
  },
  register(full_name: string, email: string, password: string): Promise<AuthResponse> {
    return requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    })
  },
  login(email: string, password: string): Promise<AuthResponse> {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },
  me(): Promise<UserProfile> {
    return requestJson('/api/auth/me')
  },
  getExamples(): Promise<ExampleProblem[]> {
    return requestJson('/api/examples')
  },
  getStandardForm(problem: LPProblemInput): Promise<StandardFormResponse> {
    return requestJson('/api/standard-form', {
      method: 'POST',
      body: JSON.stringify(problem),
    })
  },
  solve(problem: LPProblemInput): Promise<SimplexResultResponse> {
    return requestJson('/api/solve', {
      method: 'POST',
      body: JSON.stringify(problem),
    })
  },
  getGraphical(problem: LPProblemInput): Promise<GraphicalResponse> {
    return requestJson('/api/graphical', {
      method: 'POST',
      body: JSON.stringify(problem),
    })
  },
  parseText(text: string): Promise<ParseTextResponse> {
    return requestJson('/api/parse-text', {
      method: 'POST',
      body: JSON.stringify({ text }),
    })
  },
}

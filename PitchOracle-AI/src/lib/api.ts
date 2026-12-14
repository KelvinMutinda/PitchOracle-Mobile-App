import { storage } from './storage'

export type Outcome = 'home' | 'draw' | 'away'

export interface Absence {
  player: string
  position?: 'GK' | 'DEF' | 'MID' | 'FWD'
  reason?: 'injury' | 'suspension' | 'illness' | 'other'
  status?: 'out' | 'doubtful'
  isFirstTeam?: boolean
}

export interface TeamSide {
  name: string
  logo?: string
  form?: string
  lineupStrength?: number
  absences?: Absence[]
}

export interface Match {
  _id: string
  league: string
  season?: string
  kickoff: string
  venue?: string
  home: TeamSide
  away: TeamSide
  status: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled'
  odds?: { home?: number; draw?: number; away?: number }
  prediction?: {
    homeWin?: number
    draw?: number
    awayWin?: number
    predictedOutcome?: Outcome
    confidence?: number
    isValuePick?: boolean
  }
  result?: { homeGoals?: number; awayGoals?: number; outcome?: Outcome }
  predictionCorrect?: boolean | null
  isPublished: boolean
}

export interface User {
  _id?: string
  firstName?: string
  lastName?: string
  email: string
  role: 'admin' | 'user'
}

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://pitchoracle-ai.onrender.com'

export const TOKEN_KEY = 'token'
export const USER_KEY = 'user'

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean // send the Bearer token (default true)
}

export async function api<T>(path: string, { method = 'GET', body, auth = true }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) {
    const token = await storage.get(TOKEN_KEY)
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 60_000)

  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message ?? 'Something went wrong.')
    return data as T
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('The server took too long to respond. Try again.')
    }
    if (err instanceof TypeError) {
      throw new Error('Could not reach the server. Check your connection and try again.')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export const pct = (n?: number) => (n == null ? '–' : `${Math.round(n * 100)}%`)

export const outcomeLabel = (m: Match, o?: Outcome) =>
  o === 'home' ? m.home.name : o === 'away' ? m.away.name : o === 'draw' ? 'Draw' : '–'

export const formatKickoff = (iso: string) =>
  new Date(iso).toLocaleString('en-KE', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
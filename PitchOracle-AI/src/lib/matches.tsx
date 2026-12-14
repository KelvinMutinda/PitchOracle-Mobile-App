// src/lib/matches.tsx
// One place for everything the Home, Results and Admin screens need from the matches API:
// the routes, the fetch/update functions, the stat helpers and a loading hook.
// If a route on your server is different, change it in ROUTES below and nothing else.

import React, { useCallback, useState } from 'react'
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { api, outcomeLabel, type Match, type Outcome } from './api'
import { Card, Button, C, F } from './ui'

/* ---------- routes ---------- */

export const ROUTES = {
  list: '/api/matches',
  adminList: '/api/matches', // change if admins have their own list route (e.g. one that includes drafts)
  one: (id: string) => `/api/matches/${id}`,
  result: (id: string) => `/api/matches/${id}/result`,
}

type ListResponse = Match[] | { matches?: Match[]; data?: Match[] }

// The server may return a plain array or { matches: [...] }; both work.
export async function fetchMatches(admin = false): Promise<Match[]> {
  const data = await api<ListResponse>(admin ? ROUTES.adminList : ROUTES.list)
  return Array.isArray(data) ? data : data.matches ?? data.data ?? []
}

export const setPublished = (id: string, isPublished: boolean) =>
  api(ROUTES.one(id), { method: 'PATCH', body: { isPublished } })

export const saveResult = (id: string, homeGoals: number, awayGoals: number) =>
  api(ROUTES.result(id), { method: 'PATCH', body: { homeGoals, awayGoals } })

export const deleteMatch = (id: string) => api(ROUTES.one(id), { method: 'DELETE' })

/* ---------- helpers ---------- */

// Probabilities are stored as 0 to 1 on the web; this also copes with 0 to 100.
const asFraction = (n?: number) => (n == null ? undefined : n > 1 ? n / 100 : n)

export const probPct = (n?: number) => {
  const f = asFraction(n)
  return f == null ? '–' : `${Math.round(f * 100)}%`
}

export const confidencePct = (m: Match): number => {
  const p = m.prediction
  if (!p) return 0
  const c = asFraction(p.confidence)
  if (c != null) return Math.round(c * 100)
  const all = [p.homeWin, p.draw, p.awayWin].map(asFraction).filter((x): x is number => x != null)
  return all.length ? Math.round(Math.max(...all) * 100) : 0
}

export const pickText = (m: Match) => outcomeLabel(m, m.prediction?.predictedOutcome)

export const outcomeOf = (h: number, a: number): Outcome => (h > a ? 'home' : h < a ? 'away' : 'draw')

export const kickoffMs = (m: Match) => new Date(m.kickoff).getTime()

export const isFinished = (m: Match) => m.status === 'finished' || m.result?.homeGoals != null

export const actualOutcome = (m: Match): Outcome | undefined => {
  if (m.result?.outcome) return m.result.outcome
  const { homeGoals, awayGoals } = m.result ?? {}
  return homeGoals != null && awayGoals != null ? outcomeOf(homeGoals, awayGoals) : undefined
}

// true / false once a result exists, null while it is still unknown
export const isCorrect = (m: Match): boolean | null => {
  if (typeof m.predictionCorrect === 'boolean') return m.predictionCorrect
  const actual = actualOutcome(m)
  const pick = m.prediction?.predictedOutcome
  return actual && pick ? actual === pick : null
}

export type Phase = 'upcoming' | 'awaiting' | 'finished'

// finished = has a result, awaiting = kick-off has passed but no result yet
export const phase = (m: Match): Phase =>
  isFinished(m) ? 'finished' : kickoffMs(m) < Date.now() ? 'awaiting' : 'upcoming'

// Still worth showing to fans: not finished, not called off, kicked off less than 3 hours ago or later
export const isOpen = (m: Match) =>
  !isFinished(m) &&
  m.status !== 'postponed' &&
  m.status !== 'cancelled' &&
  kickoffMs(m) > Date.now() - 3 * 60 * 60 * 1000

// Finished matches we can judge, newest first
export const settled = (list: Match[]) =>
  list.filter(m => isFinished(m) && isCorrect(m) !== null).sort((a, b) => kickoffMs(b) - kickoffMs(a))

export const accuracy = (list: Match[]) => {
  const s = settled(list)
  return s.length ? Math.round((s.filter(m => isCorrect(m)).length / s.length) * 100) : 0
}

export const streak = (list: Match[]) => {
  let n = 0
  for (const m of settled(list)) {
    if (isCorrect(m)) n++
    else break
  }
  return n
}

/* ---------- loading hook ---------- */

// Loads the matches, and loads them again every time the screen comes back into focus,
// so a prediction posted on another screen shows up straight away.
export function useMatches(admin = false) {
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true) // true only for the first load or a retry
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setMatches(await fetchMatches(admin))
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load matches.')
    } finally {
      setLoading(false)
    }
  }, [admin])

  useFocusEffect(
    useCallback(() => {
      load()
    }, [load])
  )

  const retry = () => {
    setLoading(true)
    load()
  }

  return { matches, loading, error, reload: load, retry }
}

/* ---------- loading and error block ---------- */

export function DataState({
  loading, error, onRetry,
}: { loading: boolean; error: string; onRetry: () => void }) {
  if (loading) {
    return (
      <View style={st.box}>
        <ActivityIndicator color={C.navy} />
        <Text style={st.hint}>Loading… this can take a moment if the server is waking up.</Text>
      </View>
    )
  }
  if (error) {
    return (
      <Card>
        <Text style={st.error}>{error}</Text>
        <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>
          <Button label="Try again" small variant="outline" onPress={onRetry} />
        </View>
      </Card>
    )
  }
  return null
}

const st = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: 36, gap: 10 },
  hint: { fontFamily: F.r, fontSize: 12, color: C.mute, textAlign: 'center' },
  error: { fontFamily: F.m, fontSize: 13, color: C.red },
})
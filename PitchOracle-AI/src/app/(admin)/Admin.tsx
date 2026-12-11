import React, { useState } from 'react'
import { View, Text, TextInput, StyleSheet, Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, Card, Pill, StatCard, Button, C, F, useAppFonts } from '../../lib/ui'
import { outcomeOf, Outcome } from '../../lib/data'

// TODO: replace with GET /matches
type AdminMatch = {
  id: string
  home: string
  away: string
  league: string
  kickoff: string
  pick: Outcome
  prob: number
  published: boolean
  past: boolean
  result?: { h: number; a: number }
}

const SAMPLE: AdminMatch[] = [
  { id: '1', home: 'Manchester City', away: 'Chelsea', league: 'Premier League', kickoff: 'Tue, 15 Dec, 20:30', pick: 'A', prob: 50, published: true, past: false },
  { id: '2', home: 'Hull City', away: 'Tottenham Hotspur', league: 'Premier League', kickoff: 'Mon, 14 Dec, 23:00', pick: 'H', prob: 48, published: true, past: false },
  { id: '3', home: 'Crystal Palace', away: 'Manchester United', league: 'Premier League', kickoff: 'Sun, 13 Dec, 22:00', pick: 'A', prob: 45, published: true, past: false },
  { id: '4', home: 'Coventry City', away: 'Aston Villa', league: 'Premier League', kickoff: 'Sun, 13 Dec, 19:30', pick: 'H', prob: 44, published: true, past: false },
  { id: '5', home: 'Arsenal', away: 'Everton', league: 'Premier League', kickoff: 'Sat, 5 Dec, 17:30', pick: 'H', prob: 71, published: true, past: true },
  { id: '6', home: 'Liverpool', away: 'Fulham', league: 'Premier League', kickoff: 'Sat, 5 Dec, 15:00', pick: 'H', prob: 76, published: true, past: true, result: { h: 2, a: 0 } },
  { id: '7', home: 'Gor Mahia', away: 'AFC Leopards', league: 'FKF Premier League', kickoff: 'Sun, 20 Dec, 15:00', pick: 'H', prob: 52, published: false, past: false },
]

type Tab = 'all' | 'upcoming' | 'awaiting' | 'finished' | 'drafts'
const TABS: [Tab, string][] = [
  ['all', 'All'],
  ['upcoming', 'Upcoming'],
  ['awaiting', 'Awaiting result'],
  ['finished', 'Finished'],
  ['drafts', 'Drafts'],
]

const phase = (m: AdminMatch): 'upcoming' | 'awaiting' | 'finished' =>
  m.result ? 'finished' : m.past ? 'awaiting' : 'upcoming'
const pickName = (m: AdminMatch) => (m.pick === 'H' ? m.home : m.pick === 'A' ? m.away : 'Draw')

function Info({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.info}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={[s.infoValue, color ? { color } : null]}>{value}</Text>
    </View>
  )
}

export default function Admin() {
  const router = useRouter()
  const loaded = useAppFonts()
  const [matches, setMatches] = useState<AdminMatch[]>(SAMPLE)
  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [sc, setSc] = useState({ h: '', a: '' })
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [err, setErr] = useState('')
  if (!loaded) return null

  const finished = matches.filter(m => m.result)
  const correct = finished.filter(m => outcomeOf(m.result!.h, m.result!.a) === m.pick).length
  const upcoming = matches.filter(m => phase(m) === 'upcoming').length
  const awaiting = matches.filter(m => phase(m) === 'awaiting').length

  const list = matches.filter(m => {
    const okTab = tab === 'all' ? true : tab === 'drafts' ? !m.published : phase(m) === tab
    const text = `${m.home} ${m.away} ${m.league}`.toLowerCase()
    return okTab && text.includes(q.trim().toLowerCase())
  })

  const togglePublish = (id: string) =>
    setMatches(p => p.map(m => (m.id === id ? { ...m, published: !m.published } : m))) // TODO: PATCH /matches/{id}

  const startResult = (m: AdminMatch) => {
    setEditing(m.id)
    setSc({ h: m.result ? String(m.result.h) : '', a: m.result ? String(m.result.a) : '' })
    setErr('')
  }

  const saveResult = (id: string) => {
    if (sc.h === '' || sc.a === '') return setErr('Enter both scores.')
    setMatches(p => p.map(m => (m.id === id ? { ...m, past: true, result: { h: +sc.h, a: +sc.a } } : m))) // TODO: PATCH /matches/{id}/result
    setEditing(null)
    setErr('')
  }

  const remove = (id: string) => {
    setMatches(p => p.filter(m => m.id !== id)) // TODO: DELETE /matches/{id}
    setConfirmId(null)
  }

  return (
    <Screen role="admin">
      <View style={s.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Admin dashboard</Text>
          <Text style={s.subtitle}>Manage matches, publish predictions and enter final scores.</Text>
        </View>
        <Button label="Post prediction" onPress={() => router.push('/prediction' as any)} small />
      </View>

      <View style={s.stats}>
        <StatCard icon="football-outline" label="Matches" value={String(matches.length)} />
        <StatCard icon="calendar-outline" label="Upcoming" value={String(upcoming)} />
        <StatCard icon="time-outline" label="Need a result" value={String(awaiting)} />
        <StatCard
          icon="locate-outline"
          label={`Accuracy (${correct} of ${finished.length})`}
          value={finished.length ? `${Math.round((correct / finished.length) * 100)}%` : '–'}
        />
      </View>

      {/* Filters */}
      <View style={s.tabs}>
        {TABS.map(([k, label]) => (
          <Text key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabOn]}>
            {label}
          </Text>
        ))}
      </View>
      <TextInput
        style={s.search}
        value={q}
        onChangeText={setQ}
        placeholder="Search team or league"
        placeholderTextColor="#9CA3AF"
      />

      {/* Matches */}
      {list.length === 0 ? (
        <Text style={s.empty}>No matches in this view.</Text>
      ) : (
        list.map(m => {
          const ok = m.result ? outcomeOf(m.result.h, m.result.a) === m.pick : null
          return (
            <Card key={m.id} style={{ marginBottom: 10 }}>
              <View style={s.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.teams}>
                    {m.home} vs {m.away}
                  </Text>
                  <Text style={s.meta}>{m.league}</Text>
                </View>
                <Pill text={m.published ? 'Published' : 'Draft'} tone={m.published ? 'good' : 'warn'} />
              </View>

              <View style={s.infoRow}>
                <Info label="Kick-off" value={m.kickoff} />
                <Info label="Prediction" value={`${pickName(m)} (${m.prob}%)`} />
                <Info
                  label="Result"
                  value={m.result ? `${m.result.h} - ${m.result.a}${ok ? ' ✓' : ' ✗'}` : '–'}
                  color={ok === null ? undefined : ok ? C.green : C.red}
                />
              </View>

              {editing === m.id ? (
                <View style={s.editRow}>
                  <TextInput
                    style={s.scoreInput}
                    value={sc.h}
                    onChangeText={v => setSc(p => ({ ...p, h: v.replace(/\D/g, '').slice(0, 2) }))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#9CA3AF"
                  />
                  <Text style={s.dash}>-</Text>
                  <TextInput
                    style={s.scoreInput}
                    value={sc.a}
                    onChangeText={v => setSc(p => ({ ...p, a: v.replace(/\D/g, '').slice(0, 2) }))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="#9CA3AF"
                  />
                  <Button label="Save" small onPress={() => saveResult(m.id)} />
                  <Button label="Cancel" small variant="outline" onPress={() => setEditing(null)} />
                </View>
              ) : (
                <View style={s.actions}>
                  <Button label={m.published ? 'Unpublish' : 'Publish'} small variant="outline" onPress={() => togglePublish(m.id)} />
                  <Button label={m.result ? 'Edit result' : 'Enter result'} small variant="outline" onPress={() => startResult(m)} />
                  {confirmId === m.id ? (
                    <>
                      <Button label="Confirm delete" small variant="danger" onPress={() => remove(m.id)} />
                      <Button label="Cancel" small variant="outline" onPress={() => setConfirmId(null)} />
                    </>
                  ) : (
                    <Button label="Delete" small variant="danger" onPress={() => setConfirmId(m.id)} />
                  )}
                </View>
              )}
              {editing === m.id && err ? <Text style={s.error}>{err}</Text> : null}
            </Card>
          )
        })
      )}

      <Text style={s.note}>Showing sample data until the API is connected.</Text>
    </Screen>
  )
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 4, marginBottom: 16 },
  title: { fontFamily: F.x, fontSize: 26, color: C.ink },
  subtitle: { fontFamily: F.r, fontSize: 14, lineHeight: 21, color: '#4B5563', marginTop: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tab: {
    fontFamily: F.s,
    fontSize: 12,
    color: C.mute,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#EEF0F4',
    overflow: 'hidden',
  },
  tabOn: { backgroundColor: '#FFFFFF', color: C.ink, borderWidth: 1, borderColor: C.line },
  search: {
    height: 44,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontFamily: F.r,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    marginBottom: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  empty: { fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: 'center', marginTop: 20 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  teams: { fontFamily: F.b, fontSize: 15, color: '#111827' },
  meta: { fontFamily: F.r, fontSize: 12, color: C.mute, marginTop: 2 },
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 },
  info: { minWidth: 110 },
  infoLabel: { fontFamily: F.s, fontSize: 10, color: C.mute, textTransform: 'uppercase' },
  infoValue: { fontFamily: F.m, fontSize: 13, color: C.text, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  editRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 },
  scoreInput: {
    width: 54,
    height: 38,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 9,
    textAlign: 'center',
    fontFamily: F.b,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  dash: { fontFamily: F.b, fontSize: 18, color: C.mute },
  error: { fontFamily: F.m, fontSize: 12, color: C.red, marginTop: 8 },
  note: { fontFamily: F.r, fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
})
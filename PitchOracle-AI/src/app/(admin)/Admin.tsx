import React, { useState } from 'react'
import { View, Text, TextInput, StyleSheet, Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, Card, Pill, StatCard, Button, C, F, useAppFonts } from '../../lib/ui'
import { formatKickoff, type Match } from '../../lib/api'
import {
  useMatches, DataState, phase, isCorrect, isFinished, kickoffMs, confidencePct, pickText,
  setPublished, saveResult, deleteMatch,
} from '../../lib/matches'

type Tab = 'all' | 'upcoming' | 'awaiting' | 'finished' | 'drafts'
const TABS: [Tab, string][] = [
  ['all', 'All'],
  ['upcoming', 'Upcoming'],
  ['awaiting', 'Awaiting result'],
  ['finished', 'Finished'],
  ['drafts', 'Drafts'],
]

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
  // admin = true: uses the admin list route from lib/matches.tsx (drafts included)
  const { matches, loading, error, reload, retry } = useMatches(true)

  const [tab, setTab] = useState<Tab>('all')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<string | null>(null) // _id of the match whose score is being edited
  const [sc, setSc] = useState({ h: '', a: '' })
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null) // _id of the match with a request running
  const [scoreErr, setScoreErr] = useState('')
  const [err, setErr] = useState('') // page-level red message
  const [notice, setNotice] = useState('') // page-level green message
  if (!loaded) return null

  const finished = matches.filter(isFinished)
  const judged = finished.filter(m => isCorrect(m) !== null)
  const correct = judged.filter(m => isCorrect(m)).length
  const upcoming = matches.filter(m => phase(m) === 'upcoming').length
  const awaiting = matches.filter(m => phase(m) === 'awaiting').length
  const ready = !loading && !error

  const list = matches
    .filter(m => {
      const okTab = tab === 'all' ? true : tab === 'drafts' ? !m.isPublished : phase(m) === tab
      const text = `${m.home.name} ${m.away.name} ${m.league}`.toLowerCase()
      return okTab && text.includes(q.trim().toLowerCase())
    })
    .sort((a, b) => kickoffMs(b) - kickoffMs(a)) // newest kick-off first

  // Runs one action against the server, reloads the list, and shows a green or red message.
  const run = async (id: string, action: () => Promise<unknown>, okMsg: string) => {
    if (busyId) return // one request at a time
    setBusyId(id)
    setErr('')
    setNotice('')
    try {
      await action()
      await reload()
      setNotice(okMsg)
      return true
    } catch (e) {
      // Shows the server's message, e.g. "Not authorized" if the admin token expired.
      setErr(e instanceof Error ? e.message : 'Something went wrong.')
      return false
    } finally {
      setBusyId(null)
    }
  }

  const togglePublish = (m: Match) =>
    run(m._id, () => setPublished(m._id, !m.isPublished), m.isPublished ? 'Moved to drafts.' : 'Prediction published.')

  const startResult = (m: Match) => {
    setEditing(m._id)
    setSc({
      h: m.result?.homeGoals != null ? String(m.result.homeGoals) : '',
      a: m.result?.awayGoals != null ? String(m.result.awayGoals) : '',
    })
    setScoreErr('')
  }

  const submitResult = async (id: string) => {
    if (sc.h === '' || sc.a === '') return setScoreErr('Enter both scores.')
    setScoreErr('')
    const ok = await run(id, () => saveResult(id, Number(sc.h), Number(sc.a)), 'Result saved.')
    if (ok) setEditing(null)
  }

  const remove = async (id: string) => {
    setConfirmId(null)
    await run(id, () => deleteMatch(id), 'Match deleted.')
  }

  return (
    <Screen role="admin">
      <View style={s.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Admin dashboard</Text>
          <Text style={s.subtitle}>Manage matches, publish predictions and enter final scores.</Text>
        </View>
        <Button label="Post prediction" onPress={() => router.push('/Prediction' as any)} small />
      </View>

      <DataState loading={loading} error={error} onRetry={retry} />

      {ready && (
        <>
          <View style={s.stats}>
            <StatCard icon="football-outline" label="Matches" value={String(matches.length)} />
            <StatCard icon="calendar-outline" label="Upcoming" value={String(upcoming)} />
            <StatCard icon="time-outline" label="Need a result" value={String(awaiting)} />
            <StatCard
              icon="locate-outline"
              label={`Accuracy (${correct} of ${judged.length})`}
              value={judged.length ? `${Math.round((correct / judged.length) * 100)}%` : '–'}
            />
          </View>

          {/* Messages from the last action */}
          {notice ? <Text style={s.success}>{notice}</Text> : null}
          {err ? <Text style={s.error}>{err}</Text> : null}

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
              const ok = isFinished(m) ? isCorrect(m) : null
              const hasScore = m.result?.homeGoals != null && m.result?.awayGoals != null
              return (
                <Card key={m._id} style={{ marginBottom: 10 }}>
                  <View style={s.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.teams}>
                        {m.home.name} vs {m.away.name}
                      </Text>
                      <Text style={s.meta}>{m.league}</Text>
                    </View>
                    <Pill text={m.isPublished ? 'Published' : 'Draft'} tone={m.isPublished ? 'good' : 'warn'} />
                  </View>

                  <View style={s.infoRow}>
                    <Info label="Kick-off" value={formatKickoff(m.kickoff)} />
                    <Info label="Prediction" value={`${pickText(m)} (${confidencePct(m)}%)`} />
                    <Info
                      label="Result"
                      value={hasScore ? `${m.result!.homeGoals} - ${m.result!.awayGoals}${ok === null ? '' : ok ? ' ✓' : ' ✗'}` : '–'}
                      color={ok === null ? undefined : ok ? C.green : C.red}
                    />
                  </View>

                  {editing === m._id ? (
                    <>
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
                        <Button label="Save" small onPress={() => submitResult(m._id)} loading={busyId === m._id} />
                        <Button label="Cancel" small variant="outline" onPress={() => setEditing(null)} />
                      </View>
                      {scoreErr ? <Text style={s.scoreError}>{scoreErr}</Text> : null}
                    </>
                  ) : (
                    <View style={s.actions}>
                      <Button label={m.isPublished ? 'Unpublish' : 'Publish'} small variant="outline" onPress={() => togglePublish(m)} />
                      <Button label={hasScore ? 'Edit result' : 'Enter result'} small variant="outline" onPress={() => startResult(m)} />
                      {confirmId === m._id ? (
                        <>
                          <Button label="Confirm delete" small variant="danger" onPress={() => remove(m._id)} />
                          <Button label="Cancel" small variant="outline" onPress={() => setConfirmId(null)} />
                        </>
                      ) : (
                        <Button label="Delete" small variant="danger" onPress={() => setConfirmId(m._id)} />
                      )}
                    </View>
                  )}
                </Card>
              )
            })
          )}
        </>
      )}
    </Screen>
  )
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 4, marginBottom: 16 },
  title: { fontFamily: F.x, fontSize: 26, color: C.ink },
  subtitle: { fontFamily: F.r, fontSize: 14, lineHeight: 21, color: '#4B5563', marginTop: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  success: { fontFamily: F.s, fontSize: 12, color: C.green, marginBottom: 10 },
  error: { fontFamily: F.m, fontSize: 12, color: C.red, marginBottom: 10 },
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
  scoreError: { fontFamily: F.m, fontSize: 12, color: C.red, marginTop: 8 },
})
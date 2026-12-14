import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, Card, SectionTitle, Pill, StatCard, Bar, useAppFonts, C, F } from '../../lib/ui'
import { useAuth } from '../../context/AuthContext'
import { formatKickoff } from '../../lib/api'
import {
  useMatches, DataState, isOpen, isCorrect, settled, accuracy, streak,
  confidencePct, probPct, pickText, kickoffMs,
} from '../../lib/matches'

export default function Home() {
  const router = useRouter()
  const loaded = useAppFonts()
  const { user } = useAuth()
  const { matches, loading, error, retry } = useMatches()
  if (!loaded) return null

  // Only published matches are shown to fans.
  const published = matches.filter(m => m.isPublished)
  const results = settled(published) // finished and judged, newest first
  const last8 = results.slice(0, 8)
  const upcoming = published.filter(isOpen).sort((a, b) => kickoffMs(a) - kickoffMs(b))
  const featured = [...upcoming].sort((a, b) => confidencePct(b) - confidencePct(a))[0]
  const rest = featured ? upcoming.filter(m => m._id !== featured._id) : []
  const ready = !loading && !error

  return (
    <Screen role="auto">
      <View style={s.titleBlock}>
        <Text style={s.title}>Hello, {user?.firstName ?? 'there'}</Text>
        <Text style={s.subtitle}>Here are today's AI match predictions and how they have performed.</Text>
      </View>

      <DataState loading={loading} error={error} onRetry={retry} />

      {ready && (
        <>
          <View style={s.statRow}>
            <StatCard icon="locate-outline" label="Accuracy" value={last8.length ? `${accuracy(last8)}%` : '–'} sub={`last ${last8.length} matches`} />
            <StatCard icon="checkmark-done-outline" label="Settled" value={String(results.length)} sub="predictions" />
            <StatCard icon="flame-outline" label="Streak" value={String(streak(results))} sub="correct in a row" />
          </View>

          <SectionTitle title="Top pick" />
          {featured ? (
            <View style={s.featured}>
              <Text style={s.featLeague}>
                {featured.league} · {formatKickoff(featured.kickoff)}
              </Text>
              <Text style={s.featTeams}>
                {featured.home.name} vs {featured.away.name}
              </Text>
              <Text style={s.featPick}>{pickText(featured)}</Text>
              <View style={{ marginTop: 12 }}>
                <View style={s.featConfRow}>
                  <Text style={s.featConf}>Confidence</Text>
                  <Text style={s.featConf}>{confidencePct(featured)}%</Text>
                </View>
                <Bar pct={confidencePct(featured)} />
              </View>
            </View>
          ) : (
            <Text style={s.empty}>No upcoming predictions yet. Check back soon.</Text>
          )}

          {rest.length > 0 && <SectionTitle title="Upcoming predictions" />}
          {rest.map(m => (
            <Card key={m._id} style={{ marginBottom: 10 }}>
              <Text style={s.meta}>
                {m.league} · {formatKickoff(m.kickoff)}
              </Text>
              <Text style={s.teams}>
                {m.home.name} vs {m.away.name}
              </Text>
              <View style={s.pickRow}>
                <Pill text={pickText(m)} tone="info" />
                {m.prediction?.isValuePick ? <Pill text="Value pick" tone="warn" /> : null}
                <Text style={s.conf}>{confidencePct(m)}%</Text>
              </View>
              <Text style={s.split}>
                {probPct(m.prediction?.homeWin)} home · {probPct(m.prediction?.draw)} draw · {probPct(m.prediction?.awayWin)} away
              </Text>
              <View style={{ marginTop: 8 }}>
                <Bar pct={confidencePct(m)} />
              </View>
            </Card>
          ))}

          <SectionTitle title="Recent results" action="View all" onAction={() => router.push('/Results' as any)} />
          {results.length === 0 ? (
            <Text style={s.empty}>No results yet. They appear once matches finish.</Text>
          ) : (
            results.slice(0, 3).map(m => {
              const ok = isCorrect(m)
              return (
                <Card key={m._id} style={{ marginBottom: 10 }}>
                  <View style={s.resultRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.teams} numberOfLines={1}>
                        {m.home.name} {m.result?.homeGoals} - {m.result?.awayGoals} {m.away.name}
                      </Text>
                      <Text style={s.meta}>
                        Predicted {pickText(m)} · {m.league}
                      </Text>
                    </View>
                    <Pill text={ok ? 'Correct' : 'Wrong'} tone={ok ? 'good' : 'bad'} />
                  </View>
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
  titleBlock: { marginTop: 4, marginBottom: 16 },
  title: { fontFamily: F.x, fontSize: 26, color: C.ink },
  subtitle: { fontFamily: F.r, fontSize: 14, lineHeight: 21, color: '#4B5563', marginTop: 6 },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  featured: { backgroundColor: C.navy, borderRadius: 18, padding: 18, marginBottom: 6 },
  featLeague: { fontFamily: F.m, fontSize: 12, color: '#B8C4E6' },
  featTeams: { fontFamily: F.x, fontSize: 20, color: '#FFFFFF', marginTop: 6 },
  featPick: { fontFamily: F.s, fontSize: 14, color: C.amber, marginTop: 6 },
  featConfRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  featConf: { fontFamily: F.m, fontSize: 12, color: '#DCE4FA' },
  meta: { fontFamily: F.r, fontSize: 12, color: C.mute },
  teams: { fontFamily: F.b, fontSize: 15, color: '#111827', marginTop: 3 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  conf: { marginLeft: 'auto', fontFamily: F.b, fontSize: 13, color: C.navy },
  split: { fontFamily: F.m, fontSize: 11, color: C.mute, marginTop: 8 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  empty: { fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: 'center', marginVertical: 14 },
})
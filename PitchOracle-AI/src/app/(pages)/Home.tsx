import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, Card, SectionTitle, Pill, StatCard, Bar, useAppFonts, C, F } from '../../lib/ui'
import { useAuth } from '../../lib/auth'
import { UPCOMING, RESULTS, accuracy, streak, isCorrect, pickLabel } from '../../lib/data'

export default function Home() {
  const router = useRouter()
  const loaded = useAppFonts()
  const user = useAuth()
  if (!loaded) return null

  const acc = accuracy(RESULTS)
  const featured = [...UPCOMING].sort((a, b) => b.confidence - a.confidence)[0]
  const rest = UPCOMING.filter(u => u.id !== featured.id)

  return (
    <Screen role="auto">
      <View style={s.titleBlock}>
        <Text style={s.title}>Hello, {user?.name ?? 'there'}</Text>
        <Text style={s.subtitle}>Here are today's AI match predictions and how they have performed.</Text>
      </View>

      <View style={s.statRow}>
        <StatCard icon="locate-outline" label="Accuracy" value={`${acc}%`} sub="last 8 matches" />
        <StatCard icon="checkmark-done-outline" label="Settled" value={String(RESULTS.length)} sub="predictions" />
        <StatCard icon="flame-outline" label="Streak" value={String(streak(RESULTS))} sub="correct in a row" />
      </View>

      <SectionTitle title="Top pick" />
      <View style={s.featured}>
        <Text style={s.featLeague}>
          {featured.league} · {featured.date} · {featured.time}
        </Text>
        <Text style={s.featTeams}>
          {featured.home} vs {featured.away}
        </Text>
        <Text style={s.featPick}>
          {pickLabel(featured.outcome, featured.home, featured.away)} ({featured.score})
        </Text>
        <View style={{ marginTop: 12 }}>
          <View style={s.featConfRow}>
            <Text style={s.featConf}>Confidence</Text>
            <Text style={s.featConf}>{featured.confidence}%</Text>
          </View>
          <Bar pct={featured.confidence} />
        </View>
      </View>

      <SectionTitle title="Upcoming predictions" />
      {rest.map(u => (
        <Card key={u.id} style={{ marginBottom: 10 }}>
          <Text style={s.meta}>
            {u.league} · {u.date} · {u.time}
          </Text>
          <Text style={s.teams}>
            {u.home} vs {u.away}
          </Text>
          <View style={s.pickRow}>
            <Pill text={pickLabel(u.outcome, u.home, u.away)} tone="info" />
            <Text style={s.score}>{u.score}</Text>
            <Text style={s.conf}>{u.confidence}%</Text>
          </View>
          <View style={{ marginTop: 8 }}>
            <Bar pct={u.confidence} />
          </View>
        </Card>
      ))}

      <SectionTitle title="Recent results" action="View all" onAction={() => router.push('/Results' as any)} />
      {RESULTS.slice(0, 3).map(r => (
        <Card key={r.id} style={{ marginBottom: 10 }}>
          <View style={s.resultRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.teams} numberOfLines={1}>
                {r.home} {r.actual.h} - {r.actual.a} {r.away}
              </Text>
              <Text style={s.meta}>
                Predicted {r.pred.h}-{r.pred.a} · {r.league}
              </Text>
            </View>
            <Pill text={isCorrect(r) ? 'Correct' : 'Wrong'} tone={isCorrect(r) ? 'good' : 'bad'} />
          </View>
        </Card>
      ))}

      <Text style={s.note}>Showing sample data until the API is connected.</Text>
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
  score: { fontFamily: F.b, fontSize: 13, color: C.text },
  conf: { marginLeft: 'auto', fontFamily: F.b, fontSize: 13, color: C.navy },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { fontFamily: F.r, fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
})
import React, { useState } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { Screen, Card, Pill, Bar, useAppFonts, C, F } from '../../lib/ui'
import { formatKickoff } from '../../lib/api'
import {
  useMatches, DataState, settled, accuracy, isCorrect, confidencePct, pickText,
} from '../../lib/matches'

type Filter = 'all' | 'correct' | 'wrong'

export default function Results() {
  const loaded = useAppFonts()
  const [filter, setFilter] = useState<Filter>('all')
  const { matches, loading, error, retry } = useMatches()
  if (!loaded) return null

  // Published matches that have a final score, newest first
  const all = settled(matches.filter(m => m.isPublished))
  const correct = all.filter(m => isCorrect(m)).length
  const avgConf = all.length ? Math.round(all.reduce((t, m) => t + confidencePct(m), 0) / all.length) : 0
  const list = all.filter(m => (filter === 'all' ? true : filter === 'correct' ? isCorrect(m) : !isCorrect(m)))
  const ready = !loading && !error

  return (
    <Screen role="auto">
      <View style={s.titleBlock}>
        <Text style={s.title}>Results</Text>
        <Text style={s.subtitle}>How our predictions compare with the final scores.</Text>
      </View>

      <DataState loading={loading} error={error} onRetry={retry} />

      {ready && (
        <>
          <Card>
            <View style={s.summaryTop}>
              <View>
                <Text style={s.big}>{all.length ? `${accuracy(all)}%` : '–'}</Text>
                <Text style={s.mut}>
                  {correct} of {all.length} correct
                </Text>
              </View>
              <View style={s.miniStats}>
                <View style={s.mini}>
                  <Text style={s.miniValue}>{all.length}</Text>
                  <Text style={s.miniLabel}>Settled</Text>
                </View>
                <View style={s.mini}>
                  <Text style={s.miniValue}>{all.length ? `${avgConf}%` : '–'}</Text>
                  <Text style={s.miniLabel}>Avg. confidence</Text>
                </View>
              </View>
            </View>
            <View style={{ marginTop: 14 }}>
              <Bar pct={accuracy(all)} color={C.green} />
            </View>
          </Card>

          <View style={s.chips}>
            {([
              ['all', 'All'],
              ['correct', 'Correct'],
              ['wrong', 'Wrong'],
            ] as [Filter, string][]).map(([k, label]) => (
              <Pressable key={k} onPress={() => setFilter(k)} style={[s.chip, filter === k && s.chipOn]}>
                <Text style={[s.chipText, filter === k && s.chipTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          {list.length === 0 ? (
            <Text style={s.empty}>
              {all.length === 0 ? 'No results yet. They appear once matches finish.' : 'No results in this filter.'}
            </Text>
          ) : (
            list.map(m => {
              const ok = isCorrect(m)
              return (
                <Card key={m._id} style={{ marginBottom: 10 }}>
                  <View style={s.rowTop}>
                    <Text style={s.meta}>
                      {m.league} · {formatKickoff(m.kickoff)}
                    </Text>
                    <Pill text={ok ? 'Correct' : 'Wrong'} tone={ok ? 'good' : 'bad'} />
                  </View>

                  <View style={s.scoreRow}>
                    <Text style={s.team} numberOfLines={1}>
                      {m.home.name}
                    </Text>
                    <Text style={s.score}>
                      {m.result?.homeGoals} - {m.result?.awayGoals}
                    </Text>
                    <Text style={[s.team, { textAlign: 'right' }]} numberOfLines={1}>
                      {m.away.name}
                    </Text>
                  </View>

                  <View style={s.predBox}>
                    <Text style={s.predText}>Predicted: {pickText(m)}</Text>
                    <Text style={s.predConf}>{confidencePct(m)}%</Text>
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
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { fontFamily: F.x, fontSize: 38, color: C.navy },
  mut: { fontFamily: F.m, fontSize: 12, color: C.mute },
  miniStats: { flexDirection: 'row', gap: 10 },
  mini: { backgroundColor: '#F4F6FB', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  miniValue: { fontFamily: F.x, fontSize: 18, color: C.ink },
  miniLabel: { fontFamily: F.m, fontSize: 10, color: C.mute },
  chips: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { fontFamily: F.m, fontSize: 12, color: C.text },
  chipTextOn: { color: '#FFFFFF' },
  empty: { fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: 'center', marginTop: 20 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { fontFamily: F.r, fontSize: 12, color: C.mute, flex: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  team: { flex: 1, fontFamily: F.b, fontSize: 14, color: '#111827' },
  score: { fontFamily: F.x, fontSize: 20, color: C.ink },
  predBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: '#F7F8FB',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  predText: { flex: 1, fontFamily: F.m, fontSize: 12, color: C.text },
  predConf: { fontFamily: F.b, fontSize: 12, color: C.navy },
})
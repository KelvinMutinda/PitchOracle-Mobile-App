import React, { useState } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { Screen, Card, Pill, Bar, useAppFonts, C, F } from '../../lib/ui'
import { RESULTS, accuracy, isCorrect, isExact, pickLabel } from '../../lib/data'

type Filter = 'all' | 'correct' | 'wrong'

export default function Results() {
  const loaded = useAppFonts()
  const [filter, setFilter] = useState<Filter>('all')
  if (!loaded) return null

  const correct = RESULTS.filter(isCorrect).length
  const exact = RESULTS.filter(isExact).length
  const avgConf = Math.round(RESULTS.reduce((t, r) => t + r.pred.confidence, 0) / RESULTS.length)
  const list = RESULTS.filter(r => (filter === 'all' ? true : filter === 'correct' ? isCorrect(r) : !isCorrect(r)))

  return (
    <Screen role="auto">
      <View style={s.titleBlock}>
        <Text style={s.title}>Results</Text>
        <Text style={s.subtitle}>How our predictions compare with the final scores.</Text>
      </View>

      <Card>
        <View style={s.summaryTop}>
          <View>
            <Text style={s.big}>{accuracy(RESULTS)}%</Text>
            <Text style={s.mut}>
              {correct} of {RESULTS.length} correct
            </Text>
          </View>
          <View style={s.miniStats}>
            <View style={s.mini}>
              <Text style={s.miniValue}>{exact}</Text>
              <Text style={s.miniLabel}>Exact scores</Text>
            </View>
            <View style={s.mini}>
              <Text style={s.miniValue}>{avgConf}%</Text>
              <Text style={s.miniLabel}>Avg. confidence</Text>
            </View>
          </View>
        </View>
        <View style={{ marginTop: 14 }}>
          <Bar pct={accuracy(RESULTS)} color={C.green} />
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
        <Text style={s.empty}>No results in this filter.</Text>
      ) : (
        list.map(r => {
          const ok = isCorrect(r)
          return (
            <Card key={r.id} style={{ marginBottom: 10 }}>
              <View style={s.rowTop}>
                <Text style={s.meta}>
                  {r.league} · {r.date}
                </Text>
                <View style={s.badges}>
                  {isExact(r) ? <Pill text="Exact score" tone="warn" /> : null}
                  <Pill text={ok ? 'Correct' : 'Wrong'} tone={ok ? 'good' : 'bad'} />
                </View>
              </View>

              <View style={s.scoreRow}>
                <Text style={s.team} numberOfLines={1}>
                  {r.home}
                </Text>
                <Text style={s.score}>
                  {r.actual.h} - {r.actual.a}
                </Text>
                <Text style={[s.team, { textAlign: 'right' }]} numberOfLines={1}>
                  {r.away}
                </Text>
              </View>

              <View style={s.predBox}>
                <Text style={s.predText}>
                  Predicted: {pickLabel(r.pred.outcome, r.home, r.away)} ({r.pred.h}-{r.pred.a})
                </Text>
                <Text style={s.predConf}>{r.pred.confidence}%</Text>
              </View>
            </Card>
          )
        })
      )}

      <Text style={s.note}>Showing sample data until the API is connected.</Text>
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
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { fontFamily: F.m, fontSize: 12, color: C.text },
  chipTextOn: { color: '#FFFFFF' },
  empty: { fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: 'center', marginTop: 20 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badges: { flexDirection: 'row', gap: 6 },
  meta: { fontFamily: F.r, fontSize: 12, color: C.mute },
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
  note: { fontFamily: F.r, fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
})
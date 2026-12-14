// src/app/(admin)/PostPrediction.tsx  (keep it wherever it lives now; both imports are two levels up)

import React, { useState } from 'react'
import { View, Text, Pressable, TextInput, StyleSheet, Platform } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import * as XLSX from 'xlsx'
import { Screen, Card, Field, Button, C, F, useAppFonts } from '../../lib/ui'
import { api } from '../../lib/api'

/* ---------- form model ---------- */

const EMPTY = {
  league: '', season: '2026/27', date: '', time: '', venue: '',
  homeName: '', awayName: '', homeForm: '', awayForm: '', homeLineup: '', awayLineup: '',
  oddsH: '', oddsD: '', oddsA: '', probH: '', probD: '', probA: '', modelVersion: '',
}
type Form = typeof EMPTY

const LEAGUES = [
  'Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1',
  'Champions League', 'Europa League', 'FKF Premier League',
]

const SHEET_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'text/comma-separated-values',
]

const TEMPLATE_HEADERS = [
  'League', 'Season', 'Date', 'Time', 'Venue', 'Home Team', 'Away Team', 'Home Last 5', 'Away Last 5',
  'Home Lineup', 'Away Lineup', 'Home Odds', 'Draw Odds', 'Away Odds', 'Home Prob', 'Draw Prob', 'Away Prob', 'Model Version',
]

// Column names accepted in the sheet (spaces, case and symbols are ignored)
const ALIASES: Record<keyof Form, string[]> = {
  league: ['league', 'competition'], season: ['season'], date: ['date', 'matchdate'],
  time: ['time', 'kickoff', 'startingtime'], venue: ['venue', 'stadium'],
  homeName: ['hometeam', 'home'], awayName: ['awayteam', 'away'],
  homeForm: ['homelast5', 'homeform'], awayForm: ['awaylast5', 'awayform'],
  homeLineup: ['homelineup', 'homelineupstrength'], awayLineup: ['awaylineup', 'awaylineupstrength'],
  oddsH: ['homeodds'], oddsD: ['drawodds'], oddsA: ['awayodds'],
  probH: ['homeprob'], probD: ['drawprob'], probA: ['awayprob'], modelVersion: ['modelversion', 'version'],
}

/* ---------- helpers ---------- */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const pad = (n: number) => String(n).padStart(2, '0')
const num = (v: string) => (v.trim() === '' ? NaN : Number(v))

const fmtDate = (v: unknown): string => {
  if (v instanceof Date && !isNaN(v.getTime())) {
    const d = new Date(v.getTime() + 30000)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  return String(v ?? '').trim()
}
const fmtTime = (v: unknown): string => {
  if (v instanceof Date && !isNaN(v.getTime())) {
    const d = new Date(v.getTime() + 30000)
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  if (typeof v === 'number') {
    const mins = Math.round((v % 1) * 24 * 60)
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`
  }
  return String(v ?? '').trim().slice(0, 5)
}

const parseRows = (rows: Record<string, unknown>[]): Form[] => {
  const out: Form[] = []
  for (const row of rows) {
    const g: Form = { ...EMPTY }
    for (const key of Object.keys(row)) {
      const field = (Object.keys(ALIASES) as (keyof Form)[]).find(k => ALIASES[k].includes(norm(key)))
      if (!field) continue
      const v = row[key]
      g[field] = field === 'date' ? fmtDate(v) : field === 'time' ? fmtTime(v) : String(v ?? '').trim()
    }
    if (g.homeName && g.awayName) out.push(g)
  }
  return out
}

/* ---------- talking to the backend ---------- */

// Turns the form into the shape of the backend's Match type.
// Probabilities go as 0 to 1 (52 becomes 0.52), the same way the web app reads them.
const buildMatch = (
  g: Form, published: boolean, homeMissing: string[] = [], awayMissing: string[] = []
) => {
  // Date + time are read as Kenya time (UTC+3) and sent as an ISO timestamp.
  const kickoff = new Date(`${g.date}T${g.time}:00+03:00`)
  if (isNaN(kickoff.getTime())) throw new Error('Invalid date or time.')

  const probs = [num(g.probH), num(g.probD), num(g.probA)].map(p => p / 100)
  const top = probs.indexOf(Math.max(...probs))
  const outcomes = ['home', 'draw', 'away'] as const
  const absences = (names: string[]) =>
    names.map(n => n.trim()).filter(Boolean).map(player => ({ player, status: 'out' as const }))

  return {
    league: g.league,
    season: g.season || undefined,
    kickoff: kickoff.toISOString(),
    venue: g.venue || undefined,
    status: 'scheduled',
    home: {
      name: g.homeName.trim(),
      form: g.homeForm || undefined,
      lineupStrength: g.homeLineup === '' ? undefined : num(g.homeLineup),
      absences: absences(homeMissing),
    },
    away: {
      name: g.awayName.trim(),
      form: g.awayForm || undefined,
      lineupStrength: g.awayLineup === '' ? undefined : num(g.awayLineup),
      absences: absences(awayMissing),
    },
    odds: { home: num(g.oddsH), draw: num(g.oddsD), away: num(g.oddsA) },
    prediction: {
      homeWin: probs[0],
      draw: probs[1],
      awayWin: probs[2],
      predictedOutcome: outcomes[top],
      confidence: probs[top],
    },
    modelVersion: g.modelVersion, // ignored by the server if your schema has no such field
    isPublished: published,
  }
}

// Needs a logged-in admin: api() attaches the saved token automatically.
const send = (g: Form, published: boolean, homeMissing: string[] = [], awayMissing: string[] = []) =>
  api('/api/matches', { method: 'POST', body: buildMatch(g, published, homeMissing, awayMissing) })

/* ---------- small components (kept outside the page so inputs keep focus) ---------- */

type TeamProps = {
  title: string; namePh: string; name: string; onName: (v: string) => void
  form: string; onForm: (v: string) => void; lineup: string; onLineup: (v: string) => void
  missing: string[]; onMissing: (v: string[]) => void
}

function TeamCard(p: TeamProps) {
  return (
    <Card style={s.half}>
      <Text style={s.cardTitle}>{p.title}</Text>
      <Field label="Team name" placeholder={p.namePh} value={p.name} onChangeText={p.onName} />
      <View style={s.twoCol}>
        <Field
          label="Last 5 results"
          placeholder="WWDLW"
          value={p.form}
          autoCapitalize="characters"
          onChangeText={v => p.onForm(v.toUpperCase().replace(/[^WDL]/g, '').slice(0, 5))}
          wrapStyle={{ flex: 1 }}
        />
        <Field
          label="Lineup strength (0-100)"
          placeholder="85"
          value={p.lineup}
          keyboardType="number-pad"
          onChangeText={v => p.onLineup(v.replace(/\D/g, '').slice(0, 3))}
          wrapStyle={{ flex: 1 }}
        />
      </View>
      <View style={s.divider} />
      <View style={s.rowBetween}>
        <Text style={s.label}>Missing players</Text>
        <Button label="Add player" small variant="outline" onPress={() => p.onMissing([...p.missing, ''])} />
      </View>
      {p.missing.length === 0 ? (
        <Text style={s.mute}>No missing players added.</Text>
      ) : (
        p.missing.map((m, i) => (
          <View key={i} style={s.missRow}>
            <TextInput
              style={s.missInput}
              value={m}
              placeholder="Player name"
              placeholderTextColor="#9CA3AF"
              onChangeText={v => p.onMissing(p.missing.map((x, j) => (j === i ? v : x)))}
            />
            <Pressable hitSlop={8} onPress={() => p.onMissing(p.missing.filter((_, j) => j !== i))}>
              <Ionicons name="close-circle" size={22} color="#9CA3AF" />
            </Pressable>
          </View>
        ))
      )}
    </Card>
  )
}

function OddsBlock(p: {
  title: string; odds: string; prob: string; onOdds: (v: string) => void; onProb: (v: string) => void
}) {
  return (
    <View style={s.oddsBox}>
      <Text style={s.oddsTitle}>{p.title}</Text>
      <Field label="Bookmaker odds" placeholder="1.85" value={p.odds} keyboardType="decimal-pad"
        onChangeText={v => p.onOdds(v.replace(/[^0-9.]/g, '').slice(0, 6))} />
      <Field label="Model probability (%)" placeholder="45" value={p.prob} keyboardType="decimal-pad"
        onChangeText={v => p.onProb(v.replace(/[^0-9.]/g, '').slice(0, 5))} />
    </View>
  )
}

/* ---------- page ---------- */

export default function PostPrediction() {
  const router = useRouter()
  const loaded = useAppFonts()
  const [f, setF] = useState<Form>(EMPTY)
  const [homeMissing, setHomeMissing] = useState<string[]>([])
  const [awayMissing, setAwayMissing] = useState<string[]>([])
  const [leagueFilter, setLeagueFilter] = useState('')
  const [publishNow, setPublishNow] = useState(true)
  const [games, setGames] = useState<Form[]>([])
  const [uploadMsg, setUploadMsg] = useState('')
  const [uploadOk, setUploadOk] = useState(false) // turns the upload message green
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  if (!loaded) return null

  const set = (k: keyof Form) => (v: string) => setF(p => ({ ...p, [k]: v }))
  const probSum = [f.probH, f.probD, f.probA].reduce((t, v) => t + (isNaN(num(v)) ? 0 : num(v)), 0)
  const leagues = LEAGUES.filter(l => l.toLowerCase().includes(leagueFilter.trim().toLowerCase()))

  const favourite = (() => {
    const p = [num(f.probH), num(f.probD), num(f.probA)]
    if (p.some(isNaN)) return ''
    const i = p.indexOf(Math.max(...p))
    return i === 0 ? f.homeName || 'Home win' : i === 2 ? f.awayName || 'Away win' : 'Draw'
  })()

  /* ----- Excel / CSV ----- */
  const downloadTemplate = () => {
    if (Platform.OS !== 'web') {
      setUploadOk(false)
      setUploadMsg('Template download works on the web version. Columns: ' + TEMPLATE_HEADERS.join(', '))
      return
    }
    const sample = 'Premier League,2026/27,2026-12-19,17:30,Old Trafford,Manchester United,Everton,WWDLW,LDWWD,85,80,1.85,3.60,4.20,52,26,22,v1.0'
    const blob = new Blob([TEMPLATE_HEADERS.join(',') + '\n' + sample + '\n'], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'matches-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const pickFile = async () => {
    setUploadMsg('')
    setUploadOk(false)
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: SHEET_TYPES, copyToCacheDirectory: true })
      if (res.canceled) return
      const asset = res.assets[0]
      const buf = await (await fetch(asset.uri)).arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array', cellDates: true })
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: true })
      const parsed = parseRows(rows).slice(0, 500)
      setGames(parsed)
      setUploadMsg(
        parsed.length
          ? `Found ${parsed.length} games in ${asset.name}.`
          : 'No games found. Check the column names against the template (Home Team and Away Team are required).'
      )
    } catch (e) {
      setUploadMsg(e instanceof Error ? e.message : 'Could not read that file.')
    }
  }

  // Sends every game one by one. A bad row no longer stops the rest,
  // and the rows that failed stay in the list so you can fix the file and retry.
  const importGames = async () => {
    setBusy(true)
    setUploadOk(false)
    let ok = 0
    const failed: Form[] = []
    const reasons: string[] = []

    for (const g of games) {
      try {
        await send(g, publishNow)
        ok++
      } catch (e) {
        failed.push(g)
        reasons.push(`${g.homeName} vs ${g.awayName}: ${e instanceof Error ? e.message : 'failed'}`)
      }
    }

    setGames(failed)
    setUploadOk(ok > 0)
    setUploadMsg(
      `${ok} ${ok === 1 ? 'game' : 'games'} ${publishNow ? 'published' : 'saved as drafts'}.` +
        (failed.length ? ` ${failed.length} failed. ${reasons.slice(0, 3).join(' | ')}` : '')
    )
    setBusy(false)
  }

  /* ----- single prediction ----- */
  const validate = (): string => {
    if (!f.league) return 'Select a league.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return 'Enter the match date as YYYY-MM-DD.'
    if (!/^\d{2}:\d{2}$/.test(f.time)) return 'Enter the starting time as HH:MM (24-hour).'
    if (!f.homeName.trim() || !f.awayName.trim()) return 'Enter both team names.'
    if (f.homeName.trim().toLowerCase() === f.awayName.trim().toLowerCase()) return 'The two teams must be different.'
    for (const [v, label] of [[f.homeLineup, 'Home'], [f.awayLineup, 'Away']] as [string, string][]) {
      if (v !== '' && (num(v) < 0 || num(v) > 100)) return `${label} lineup strength must be between 0 and 100.`
    }
    for (const [v, label] of [[f.oddsH, 'Home'], [f.oddsD, 'Draw'], [f.oddsA, 'Away']] as [string, string][]) {
      if (!(num(v) > 1)) return `${label} bookmaker odds must be a number above 1.`
    }
    for (const [v, label] of [[f.probH, 'Home'], [f.probD, 'Draw'], [f.probA, 'Away']] as [string, string][]) {
      if (isNaN(num(v)) || num(v) < 0 || num(v) > 100) return `${label} model probability must be between 0 and 100.`
    }
    if (Math.abs(probSum - 100) > 1) return `Model probabilities must add up to 100% (now ${probSum.toFixed(1)}%).`
    if (!f.modelVersion.trim()) return 'Enter the model version.'
    return ''
  }

  const publish = async () => {
    setNotice('')
    const problem = validate()
    if (problem) return setError(problem)
    setError('')
    try {
      setBusy(true)
      await send(f, publishNow, homeMissing, awayMissing)
      setNotice(publishNow ? 'Prediction published.' : 'Prediction saved as a draft.')
      setF(EMPTY)
      setHomeMissing([])
      setAwayMissing([])
    } catch (e) {
      // Shows the server's message, e.g. "Not authorized" if the admin token is missing or expired.
      setError(e instanceof Error ? e.message : 'Could not publish the prediction.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen role="admin">
      <View style={s.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Post a prediction</Text>
          <Text style={s.subtitle}>Add a match, its team news, the bookmaker odds and the model's probabilities.</Text>
        </View>
        <Button label="Back to dashboard" small variant="outline" onPress={() => router.replace('/Admin' as any)} />
      </View>

      {/* Excel upload */}
      <Card>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>Upload games from Excel</Text>
            <Text style={s.mute}>Add many games at once. One game per row, first sheet only.</Text>
          </View>
          <Button label="Download template" small variant="outline" onPress={downloadTemplate} />
        </View>
        <Pressable style={s.drop} onPress={pickFile}>
          <Ionicons name="cloud-upload-outline" size={26} color="#4B5563" />
          <Text style={s.dropTitle}>Tap to choose an Excel file</Text>
          <Text style={s.dropSub}>.xlsx, .xls or .csv, up to 500 games</Text>
        </Pressable>
        {uploadMsg ? <Text style={[s.info, uploadOk && { color: C.green }]}>{uploadMsg}</Text> : null}
        {games.length > 0 && (
          <View style={{ marginTop: 10 }}>
            {games.slice(0, 5).map((g, i) => (
              <Text key={i} style={s.gameLine} numberOfLines={1}>
                {g.homeName} vs {g.awayName}
                {g.date ? ` · ${g.date}` : ''}
                {g.time ? ` ${g.time}` : ''}
              </Text>
            ))}
            {games.length > 5 ? <Text style={s.mute}>+ {games.length - 5} more</Text> : null}
            <View style={{ marginTop: 12 }}>
              <Button
                label={`${publishNow ? 'Publish' : 'Save as drafts'}: ${games.length} games`}
                onPress={importGames}
                loading={busy}
              />
            </View>
          </View>
        )}
      </Card>

      {/* Match details */}
      <Card>
        <Text style={s.cardTitle}>Match details</Text>
        <Field label="Filter leagues" placeholder="Type to filter, e.g. liga" value={leagueFilter} onChangeText={setLeagueFilter} />
        <Text style={[s.label, { marginTop: 12 }]}>League</Text>
        <View style={s.chips}>
          {leagues.length === 0 ? <Text style={s.mute}>No league matches that filter.</Text> : null}
          {leagues.map(l => (
            <Pressable key={l} onPress={() => setF(p => ({ ...p, league: l }))} style={[s.chip, f.league === l && s.chipOn]}>
              <Text style={[s.chipText, f.league === l && { color: '#FFFFFF' }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.twoCol}>
          <Field label="Season" placeholder="2026/27" value={f.season} onChangeText={set('season')} wrapStyle={s.col} />
          <Field label="Match date" placeholder="YYYY-MM-DD" value={f.date} onChangeText={set('date')} wrapStyle={s.col} />
        </View>
        <View style={s.twoCol}>
          <Field label="Starting time" placeholder="HH:MM (24-hour)" value={f.time} onChangeText={set('time')} wrapStyle={s.col} />
          <Field label="Venue" placeholder="e.g. Nyayo Stadium" value={f.venue} onChangeText={set('venue')} wrapStyle={s.col} />
        </View>
      </Card>

      {/* Teams */}
      <View style={s.wrap}>
        <TeamCard
          title="Home team" namePh="e.g. Gor Mahia" name={f.homeName} onName={set('homeName')}
          form={f.homeForm} onForm={set('homeForm')} lineup={f.homeLineup} onLineup={set('homeLineup')}
          missing={homeMissing} onMissing={setHomeMissing}
        />
        <TeamCard
          title="Away team" namePh="e.g. AFC Leopards" name={f.awayName} onName={set('awayName')}
          form={f.awayForm} onForm={set('awayForm')} lineup={f.awayLineup} onLineup={set('awayLineup')}
          missing={awayMissing} onMissing={setAwayMissing}
        />
      </View>

      {/* Odds */}
      <Card>
        <Text style={s.cardTitle}>Odds and prediction</Text>
        <View style={s.wrap}>
          <OddsBlock title="Home win" odds={f.oddsH} prob={f.probH} onOdds={set('oddsH')} onProb={set('probH')} />
          <OddsBlock title="Draw" odds={f.oddsD} prob={f.probD} onOdds={set('oddsD')} onProb={set('probD')} />
          <OddsBlock title="Away win" odds={f.oddsA} prob={f.probA} onOdds={set('oddsA')} onProb={set('probA')} />
        </View>
        <Text style={[s.mute, { marginTop: 10 }, Math.abs(probSum - 100) > 1 && probSum > 0 ? { color: C.red } : null]}>
          Probabilities total: {probSum.toFixed(1)}%{favourite ? `  ·  Model favours: ${favourite}` : ''}
        </Text>
        <Field label="Model version" placeholder="v1.0" value={f.modelVersion} onChangeText={set('modelVersion')} wrapStyle={{ maxWidth: 320 }} />
      </Card>

      {/* Publish */}
      <Card>
        <Pressable style={s.check} onPress={() => setPublishNow(v => !v)}>
          <Ionicons name={publishNow ? 'checkbox' : 'square-outline'} size={22} color={C.navy} />
          <Text style={s.checkText}>Publish now (shows on the Home page)</Text>
        </Pressable>
        {error ? <Text style={s.error}>{error}</Text> : null}
        {notice ? <Text style={s.success}>{notice}</Text> : null}
        <View style={{ marginTop: 14 }}>
          <Button label="Publish prediction" onPress={publish} loading={busy} />
        </View>
      </Card>
    </Screen>
  )
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 4, marginBottom: 16 },
  title: { fontFamily: F.x, fontSize: 26, color: C.ink },
  subtitle: { fontFamily: F.r, fontSize: 14, lineHeight: 21, color: '#4B5563', marginTop: 4 },
  cardTitle: { fontFamily: F.b, fontSize: 15, color: C.ink },
  label: { fontFamily: F.s, fontSize: 12, color: C.text },
  mute: { fontFamily: F.r, fontSize: 12, lineHeight: 18, color: C.mute, marginTop: 4 },
  info: { fontFamily: F.m, fontSize: 12, color: C.blue, marginTop: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  drop: {
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderStyle: 'dashed',
    borderRadius: 14,
    backgroundColor: '#F6F7F9',
    alignItems: 'center',
    paddingVertical: 26,
    gap: 4,
  },
  dropTitle: { fontFamily: F.b, fontSize: 14, color: '#111827', marginTop: 4 },
  dropSub: { fontFamily: F.r, fontSize: 12, color: C.mute },
  gameLine: { fontFamily: F.m, fontSize: 13, color: C.text, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: C.navy, borderColor: C.navy },
  chipText: { fontFamily: F.m, fontSize: 12, color: C.text },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  half: { flexGrow: 1, flexBasis: 300, marginBottom: 0 },
  divider: { height: 1, backgroundColor: '#ECE9E3', marginVertical: 14 },
  missRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  missInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontFamily: F.r,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  oddsBox: { flexGrow: 1, flexBasis: 170, backgroundColor: '#F5F6F8', borderRadius: 12, padding: 14, marginTop: 12 },
  oddsTitle: { fontFamily: F.b, fontSize: 14, color: C.ink },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkText: { fontFamily: F.m, fontSize: 13, color: C.text, flex: 1 },
  error: { fontFamily: F.m, fontSize: 12, color: C.red, marginTop: 12 },
  success: { fontFamily: F.s, fontSize: 12, color: C.green, marginTop: 12 },
})
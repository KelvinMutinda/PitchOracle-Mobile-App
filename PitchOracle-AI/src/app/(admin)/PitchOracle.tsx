import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";

// On a real phone, set both in .env (localhost would mean the phone itself)
const API =
  process.env.EXPO_PUBLIC_ORACLE_API ??
  (Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000"); // PitchOracle AI service
const NODE_API = process.env.EXPO_PUBLIC_API_URL ?? "https://pitchoracle-ai.onrender.com"; // Node/Mongo server

type Team = { name: string; league: string };
type Probs = { H: number; D: number; A: number };
type Market = { market: string; code: string; label: string; prob: number; fair_odds: number };
type Form = { pts: number; gf: number; ga: number; sh: number; cor: number; cora: number };
type Analysis = {
  home: string;
  away: string;
  probs: Probs;
  markets: Market[];
  best_pick: Market;
  expected_goals: { home: number; away: number; total: number };
  expected_corners: { home: number; away: number; total: number };
  h2h: { n: number; pts: number; goals: number; gd: number };
  form: { home: Form; away: Form };
  elo: { home: number; away: number };
};
type Leg = Market & { fixture: string; home: string; away: string };
type Slip = {
  name: string;
  description: string;
  legs: Leg[];
  combined_prob: number;
  combined_fair_odds: number;
  n_legs: number;
  expected_legs: number;
  prob_all_but_one: number;
};
type MatchRow = {
  id: number;
  competition: string;
  kickoff: string;
  status: string;
  minute: string | null;
  minute_estimated: boolean;
  score: { home: number | null; away: number | null };
  home_api: string;
  away_api: string;
  home: string | null;
  away: string | null;
  analyzable: boolean;
};
type MarketReport = {
  label: string;
  n_test: number;
  accuracy: number;
  baseline_accuracy: number;
  log_loss: number;
  baseline_log_loss: number;
  confidence: { threshold: number; matches: number; hit_rate: number }[];
};
type Metrics = { trained_on: number; test_from: string; matches: number; markets: Record<string, MarketReport> };
type DatasetSummary = {
  available: boolean;
  matches?: number;
  from?: string;
  to?: string;
  leagues?: { league: string; matches: number }[];
  files: string[];
  with_corners?: number;
};
type DatasetRow = Record<string, string | number | null>;
type Pair = { home: string; away: string; kickoff?: string; league?: string; sample?: boolean };

const pct = (x: number) => `${Math.round(x * 100)}%`;
const pairKey = (p: Pair) => `${p.home}|${p.away}`;
const legKey = (l: Leg) => `${l.home}|${l.away}|${l.code}`;

/** "2026/27" for a kick-off in December 2026, "2025/26" for May 2026 */
const seasonFor = (iso: string) => {
  const d = new Date(iso);
  const y = d.getFullYear();
  const start = d.getMonth() >= 6 ? y : y - 1;
  return `${start}/${String(start + 1).slice(2)}`;
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function request<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    `${API}${path}`,
    body === undefined
      ? undefined
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

/** Did a leg win, given a finished score? Corner markets can't be checked from the score alone. */
function legResult(code: string, h: number, a: number): "won" | "lost" | "n/a" {
  const goals = h + a;
  const ok = (v: boolean) => (v ? "won" : "lost");
  switch (code) {
    case "H": return ok(h > a);
    case "A": return ok(a > h);
    case "1X": return ok(h >= a);
    case "X2": return ok(a >= h);
    case "O1.5": return ok(goals > 1.5);
    case "O2.5": return ok(goals > 2.5);
    case "U2.5": return ok(goals < 2.5);
    case "BTTS": return ok(h > 0 && a > 0);
    default: return "n/a";
  }
}

function statusText(m: MatchRow): string {
  switch (m.status) {
    case "IN_PLAY": return m.minute ? `LIVE ${m.minute_estimated ? "~" : ""}${m.minute}` : "LIVE";
    case "PAUSED": return "Half-time";
    case "FINISHED": return "Full time";
    case "SCHEDULED":
    case "TIMED":
      return new Date(m.kickoff).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    default: return m.status.charAt(0) + m.status.slice(1).toLowerCase();
  }
}

const shiftDate = (from: string, days: number) => {
  const d = new Date(`${from}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={s.card}>
      {!!title && <Text style={s.h2}>{title}</Text>}
      {children}
    </View>
  );
}

function Button({ label, onPress, solid, disabled }: { label: string; onPress: () => void; solid?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      style={[s.btn, solid && s.btnSolid, disabled && s.disabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={[s.btnText, solid && s.btnTextSolid]}>{label}</Text>
    </Pressable>
  );
}

function Stats({ items }: { items: [string | number, string][] }) {
  return (
    <View style={s.stats}>
      {items.map(([value, label]) => (
        <View key={label} style={s.stat}>
          <Text style={s.statValue}>{value}</Text>
          <Text style={s.muted}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function Table({ head, widths, rows }: { head: string[]; widths: number[]; rows: ReactNode[][] }) {
  return (
    <ScrollView horizontal>
      <View>
        {[head as ReactNode[], ...rows].map((row, i) => (
          <View key={i} style={[s.tr, i === 0 && s.th]}>
            {row.map((cell, j) => (
              <View key={j} style={{ width: widths[j], paddingHorizontal: 6 }}>
                {typeof cell === "object" ? cell : <Text style={i === 0 ? s.bold : s.text}>{cell}</Text>}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function TeamPicker({ visible, teams, onPick, onClose }: { visible: boolean; teams: Team[]; onPick: (name: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = teams
    .filter((t) => `${t.name} ${t.league}`.toLowerCase().includes(q))
    .sort((a, b) => a.league.localeCompare(b.league) || a.name.localeCompare(b.name));
  const close = () => { setQuery(""); onClose(); };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.page}>
        <View style={s.modalHead}>
          <TextInput style={[s.input, s.flex]} placeholder="Search team or league" placeholderTextColor="#9ca3af" value={query} onChangeText={setQuery} />
          <Button label="Close" onPress={close} />
        </View>
        <FlatList
          data={list}
          keyExtractor={(t) => t.name}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={[s.muted, s.pad]}>No teams found.</Text>}
          renderItem={({ item }) => (
            <Pressable style={s.option} onPress={() => { onPick(item.name); close(); }}>
              <Text style={s.text}>{item.name}</Text>
              <Text style={s.muted}>{item.league}</Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

export default function PitchOracle() {
  const { token } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [date, setDate] = useState(todayStr());
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [liveOn, setLiveOn] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [selected, setSelected] = useState<Pair[]>([]);
  const [mHome, setMHome] = useState("");
  const [mAway, setMAway] = useState("");
  const [analysis, setAnalysis] = useState<Analysis[]>([]);
  const [slips, setSlips] = useState<Slip[]>([]);
  const [slipsNote, setSlipsNote] = useState("");
  const [mySlip, setMySlip] = useState<Leg[]>([]);
  const [odds, setOdds] = useState<Record<string, string>>({});
  const [stake, setStake] = useState("100");
  const [slipGames, setSlipGames] = useState("8");
  const [manualTime, setManualTime] = useState("15:00");
  const [publishNow, setPublishNow] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dsOpen, setDsOpen] = useState(false);
  const [dsSummary, setDsSummary] = useState<DatasetSummary | null>(null);
  const [dsLeague, setDsLeague] = useState("");
  const [dsRows, setDsRows] = useState<DatasetRow[]>([]);
  const [picking, setPicking] = useState<"home" | "away" | null>(null);

  const teamLeague = useMemo(() => Object.fromEntries(teams.map((t) => [t.name, t.league])), [teams]);

  const groups = useMemo(() => {
    const g: Record<string, Team[]> = {};
    teams.forEach((t) => (g[t.league] ??= []).push(t));
    return g;
  }, [teams]);

  // ---------- load model info once ----------
  useEffect(() => {
    Promise.all([request<{ teams: Team[] }>("/teams"), request<Metrics>("/metrics")])
      .then(([t, m]) => {
        setTeams(t.teams);
        setMetrics(m);
      })
      .catch(() => setError(`Cannot reach the PitchOracle API at ${API}. Is it running?`));
  }, []);

  // ---------- matchday fixtures + live scores ----------
  const loadMatches = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingMatches(true);
      try {
        const r = await request<{ matches: MatchRow[] }>(`/matches?date=${date}`);
        setMatches(r.matches);
        setMatchError("");
        setUpdatedAt(new Date());
      } catch (e) {
        setMatchError((e as Error).message);
      } finally {
        if (!silent) setLoadingMatches(false);
      }
    },
    [date]
  );

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  // refresh every minute while "Live updates" is on (the free feed allows 10 requests a minute)
  useEffect(() => {
    if (!liveOn || date !== todayStr()) return;
    const id = window.setInterval(() => void loadMatches(true), 60_000);
    return () => window.clearInterval(id);
  }, [liveOn, date, loadMatches]);

  const matchFor = (home: string, away: string) => matches.find((m) => m.home === home && m.away === away);

  // ---------- choosing fixtures ----------
  const isSelected = (p: Pair) => selected.some((s) => pairKey(s) === pairKey(p));

  const toggleSelected = (p: Pair) =>
    setSelected((list) => (list.some((s) => pairKey(s) === pairKey(p)) ? list.filter((s) => pairKey(s) !== pairKey(p)) : [...list, p]));

  const addManual = () => {
    setError("");
    if (!mHome || !mAway) return setError("Choose both teams.");
    if (mHome === mAway) return setError("Choose two different teams.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(manualTime)) return setError("Enter the kick-off time as HH:MM, for example 15:00.");
    if (!isSelected({ home: mHome, away: mAway })) {
      const kickoff = new Date(`${date}T${manualTime}`).toISOString();
      setSelected((l) => [...l, { home: mHome, away: mAway, kickoff, league: teamLeague[mHome] }]);
    }
    setMHome("");
    setMAway("");
  };

  const loadSample = async () => {
    setError("");
    try {
      const r = await request<{ fixtures: Pair[] }>("/sample-fixtures?n=10");
      setSelected(r.fixtures.map((f) => ({ ...f, sample: true })));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const analyze = async () => {
    setError("");
    setBusy(true);
    try {
      const r = await request<{ fixtures: Analysis[]; slips: Slip[]; slips_note: string | null }>("/analyze", {
        fixtures: selected.map((s) => ({ home: s.home, away: s.away })),
        slip_games: Math.max(3, Math.round(Number(slipGames)) || 8),
      });
      setAnalysis(r.fixtures);
      setSlips(r.slips);
      setSlipsNote(r.slips_note ?? "");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // ---------- publish to the Home page (Node/Mongo server) ----------
  const publish = async () => {
    setError("");
    setNotice("");
    setPublishing(true);
    try {
      let existing: { home?: { name?: string }; away?: { name?: string }; kickoff?: string }[] = [];
      try {
        const r = await fetch(`${NODE_API}/api/matches?published=true&upcoming=true`);
        if (r.ok) {
          const d = await r.json();
          existing = Array.isArray(d) ? d : d.matches ?? [];
        }
      } catch {
        /* if this check fails we still try to publish */
      }

      let ok = 0, skipped = 0, failed = 0, samples = 0;
      for (const a of analysis) {
        const pair = selected.find((s) => s.home === a.home && s.away === a.away);
        if (pair?.sample) { samples++; continue; }          // random test pairings are never published
        if (!pair?.kickoff) { failed++; continue; }
        const day = pair.kickoff.slice(0, 10);
        if (existing.some((e) => e.home?.name === a.home && e.away?.name === a.away && e.kickoff?.slice(0, 10) === day)) {
          skipped++;
          continue;
        }
        const payload = {
          league: teamLeague[a.home] ?? pair.league ?? "Football",
          season: seasonFor(pair.kickoff),
          kickoff: pair.kickoff,
          home: { name: a.home, absences: [] },
          away: { name: a.away, absences: [] },
          prediction: {
            homeWin: a.probs.H,
            draw: a.probs.D,
            awayWin: a.probs.A,
            isValuePick: false,
            modelVersion: "PitchOracle v2",
            generatedAt: new Date(),
          },
          isPublished: publishNow,
        };
        const res = await fetch(`${NODE_API}/api/matches`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
        if (res.status === 401 || res.status === 403) throw new Error("Your session has expired or you are not an admin. Log in again.");
        if (res.ok) ok++; else failed++;
      }
      setNotice(
        `${publishNow ? "Published" : "Saved as draft"}: ${ok}. Already on the Home page: ${skipped}. Failed: ${failed}.` +
          (samples ? ` ${samples} sample fixture(s) were not published because they are not real matches.` : "")
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  };

  // ---------- my slip + odds calculator ----------
  const addToSlip = (a: Analysis, m: Market) => {
    const leg: Leg = { ...m, fixture: `${a.home} vs ${a.away}`, home: a.home, away: a.away };
    setMySlip((s) => [...s.filter((l) => l.fixture !== leg.fixture), leg]);
  };

  const tally = useMemo(() => {
    const rows = mySlip.map((leg) => {
      const raw = parseFloat(odds[legKey(leg)] ?? "");
      return { leg, book: Number.isFinite(raw) && raw >= 1 ? raw : null };
    });
    const prob = rows.reduce((p, r) => p * r.leg.prob, 1);
    const allBook = rows.length > 0 && rows.every((r) => r.book !== null);
    const bookOdds = allBook ? rows.reduce((p, r) => p * (r.book as number), 1) : null;
    const s = parseFloat(stake);
    const amount = Number.isFinite(s) && s > 0 ? s : 0;
    return { rows, prob, fair: rows.length ? 1 / prob : 0, bookOdds, amount };
  }, [mySlip, odds, stake]);

  // ---------- dataset viewer ----------
  useEffect(() => {
    if (!dsOpen) return;
    request<DatasetSummary>("/dataset/summary").then(setDsSummary).catch(() => setDsSummary(null));
  }, [dsOpen]);

  useEffect(() => {
    if (!dsOpen) return;
    const q = dsLeague ? `&league=${encodeURIComponent(dsLeague)}` : "";
    request<{ rows: DatasetRow[] }>(`/dataset/matches?limit=25${q}`)
      .then((r) => setDsRows(r.rows))
      .catch(() => setDsRows([]));
  }, [dsOpen, dsLeague]);

  // ---------- small render helpers ----------
  const legBadge = (leg: Leg) => {
    const m = matchFor(leg.home, leg.away);
    if (!m || m.score.home === null || m.score.away === null) return null;
    const score = `${m.score.home}–${m.score.away}`;
    if (m.status === "FINISHED") {
      const r = legResult(leg.code, m.score.home, m.score.away);
      if (r === "n/a") return <Text style={s.muted}>FT {score} · check corners yourself</Text>;
      return <Text style={r === "won" ? s.good : s.bad}>{r === "won" ? "Won" : "Lost"} · FT {score}</Text>;
    }
    if (m.status === "IN_PLAY" || m.status === "PAUSED") return <Text style={s.bad}>Live {score}</Text>;
    return null;
  };

  const minGames = Math.round(Number(slipGames)) || 8;

  return (
    <SafeAreaView style={s.page}>
      {!!error && (
        <Pressable onPress={() => setError("")}>
          <Text style={s.errorBox}>{error}  ✕</Text>
        </Pressable>
      )}
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>PitchOracle AI</Text>
          <Text style={s.muted}>
            Pick the day’s matches, let the model compare every market (win, double chance, goals, corners) and build
            slips. These are probabilities, not guarantees.
          </Text>

          <Card title="1. Matchday fixtures">
            <View style={s.between}>
              <Button label="‹" onPress={() => setDate(shiftDate(date, -1))} />
              <Text style={s.bold}>{new Date(`${date}T12:00:00`).toDateString()}</Text>
              <Button label="›" onPress={() => setDate(shiftDate(date, 1))} />
            </View>
            <View style={s.row}>
              <Button label="Today" onPress={() => setDate(todayStr())} />
              <Button label={loadingMatches ? "Loading…" : "Refresh"} onPress={() => void loadMatches()} disabled={loadingMatches} />
            </View>
            <View style={s.row}>
              <Switch value={liveOn} onValueChange={setLiveOn} />
              <Text style={s.text}>Live updates (every minute)</Text>
            </View>
            {updatedAt && <Text style={s.muted}>Updated {updatedAt.toLocaleTimeString()}</Text>}
            {!!matchError && <Text style={s.bad}>{matchError}</Text>}
            {!matchError && matches.length === 0 && !loadingMatches && (
              <Text style={s.muted}>No matches found for this date in the leagues the model knows.</Text>
            )}
            {matches.map((m) => {
              const pair: Pair | null = m.home && m.away ? { home: m.home, away: m.away, kickoff: m.kickoff, league: m.competition } : null;
              const on = pair ? isSelected(pair) : false;
              const showScore = m.score.home !== null && m.score.away !== null && m.status !== "TIMED" && m.status !== "SCHEDULED";
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: !pair }}
                  style={[s.match, !m.analyzable && s.disabled]}
                  disabled={!pair}
                  onPress={() => pair && toggleSelected(pair)}
                >
                  <Text style={s.check}>{on ? "☑" : "☐"}</Text>
                  <View style={s.flex}>
                    <Text style={s.text}>{m.home_api} vs {m.away_api}</Text>
                    <Text style={s.muted}>{m.competition}{!m.analyzable && " · not in the model, add it manually below"}</Text>
                  </View>
                  <Text style={m.status === "IN_PLAY" ? s.bad : s.muted}>
                    {showScore ? `${m.score.home}–${m.score.away} · ` : ""}{statusText(m)}
                  </Text>
                </Pressable>
              );
            })}
            <Text style={s.muted}>Scores come from a free feed and can lag the real match by a few minutes.</Text>
          </Card>

          <Card title={`2. Your selection (${selected.length} fixtures, ${selected.length * 2} teams)`}>
            <Pressable style={s.input} onPress={() => setPicking("home")}>
              <Text style={mHome ? s.text : s.muted}>{mHome || "Home team"}  ▾</Text>
            </Pressable>
            <Pressable style={s.input} onPress={() => setPicking("away")}>
              <Text style={mAway ? s.text : s.muted}>{mAway || "Away team"}  ▾</Text>
            </Pressable>
            <View style={s.row}>
              <Text style={s.text}>Kick-off</Text>
              <TextInput style={[s.input, s.small]} value={manualTime} onChangeText={setManualTime} placeholder="15:00" placeholderTextColor="#9ca3af" />
              <Button label="Add fixture" onPress={addManual} />
            </View>
            <Button label="Load 10 sample fixtures" onPress={() => void loadSample()} />
            <View style={s.chips}>
              {selected.map((p) => (
                <Pressable key={pairKey(p)} style={s.chip} accessibilityLabel={`Remove ${p.home} vs ${p.away}`} onPress={() => toggleSelected(p)}>
                  <Text style={s.chipText}>{p.home} vs {p.away}  ✕</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              <Text style={s.text}>Games per slip</Text>
              <TextInput style={[s.input, s.small]} keyboardType="number-pad" value={slipGames} onChangeText={setSlipGames} />
            </View>
            <Button solid label={busy ? "Analysing…" : "Analyse selected matches"} onPress={() => void analyze()} disabled={busy || selected.length === 0} />
            {selected.length > 0 && selected.length < minGames && <Text style={s.muted}>Slips need at least {minGames} fixtures.</Text>}
          </Card>

          {analysis.length > 0 && (
            <Card title="3. Match analysis">
              <Text style={s.muted}>Tap any market to add it to “My slip” (one per match).</Text>
              {analysis.map((a) => {
                const live = matchFor(a.home, a.away);
                return (
                  <View key={`${a.home}-${a.away}`} style={s.fixture}>
                    <Text style={s.bold}>{a.home} vs {a.away}</Text>
                    {live && <Text style={s.muted}>{live.score.home ?? "–"}–{live.score.away ?? "–"} · {statusText(live)}</Text>}
                    <View style={s.bar}>
                      <View style={{ flex: a.probs.H, backgroundColor: "#1e3a8a" }} />
                      <View style={{ flex: a.probs.D, backgroundColor: "#9ca3af" }} />
                      <View style={{ flex: a.probs.A, backgroundColor: "#d97706" }} />
                    </View>
                    <View style={s.between}>
                      <Text style={s.muted}>Home {pct(a.probs.H)}</Text>
                      <Text style={s.muted}>Draw {pct(a.probs.D)}</Text>
                      <Text style={s.muted}>Away {pct(a.probs.A)}</Text>
                    </View>
                    <Text style={s.text}>
                      Best fit: <Text style={s.bold}>{a.best_pick.label}</Text> ({pct(a.best_pick.prob)}) · Expected goals{" "}
                      {a.expected_goals.home}–{a.expected_goals.away} · Expected corners {a.expected_corners.total}
                    </Text>
                    <Text style={s.muted}>
                      Form (last 5, points per game): {a.home} {a.form.home.pts}, {a.away} {a.form.away.pts} · Goals per game:{" "}
                      {a.form.home.gf}/{a.form.home.ga} vs {a.form.away.gf}/{a.form.away.ga} · Corners per game: {a.form.home.cor} vs{" "}
                      {a.form.away.cor} · {a.h2h.n > 0 ? `Last ${a.h2h.n} meetings: ${a.h2h.goals} goals on average` : "No recent head-to-head"}
                    </Text>
                    <View style={s.chips}>
                      {a.markets.slice(0, 8).map((m) => {
                        const on = mySlip.some((l) => l.fixture === `${a.home} vs ${a.away}` && l.code === m.code);
                        return (
                          <Pressable key={m.code} style={[s.chip, on && s.chipOn]} onPress={() => addToSlip(a, m)}>
                            <Text style={[s.chipText, on && s.btnTextSolid]}>{m.label} · {pct(m.prob)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </Card>
          )}

          {analysis.length > 0 && (
            <Card title="Publish to the Home page">
              <Text style={s.muted}>
                Sends each analysed match with its win, draw and away probabilities to your Home page. Real fixtures only:
                sample fixtures are skipped, and games already published are not duplicated.
              </Text>
              <View style={s.row}>
                <Switch value={publishNow} onValueChange={setPublishNow} />
                <Text style={s.text}>Publish now (off saves drafts)</Text>
              </View>
              <Button solid label={publishing ? "Publishing…" : `Publish ${analysis.length} games`} onPress={() => void publish()} disabled={publishing} />
              {!!notice && <Text style={s.good}>{notice}</Text>}
            </Card>
          )}

          {!!slipsNote && <Text style={s.errorBox}>{slipsNote}</Text>}
          {slips.map((slip) => (
            <Card key={slip.name} title={slip.name}>
              <Text style={s.muted}>{slip.description}</Text>
              {slip.legs.map((leg) => (
                <View key={legKey(leg)} style={s.leg}>
                  <View style={s.flex}>
                    <Text style={s.bold}>{leg.fixture}</Text>
                    <Text style={s.text}>{leg.label}</Text>
                    {legBadge(leg)}
                    {leg.prob < 0.6 && <Text style={s.muted}>low confidence</Text>}
                  </View>
                  <Text style={s.statValue}>{pct(leg.prob)}</Text>
                </View>
              ))}
              <Stats
                items={[
                  [`${slip.expected_legs} of ${slip.n_legs}`, "Legs expected to win"],
                  [pct(slip.prob_all_but_one), "Chance at most one leg fails"],
                  [pct(slip.combined_prob), "Chance every leg wins"],
                  [slip.combined_fair_odds, "Model odds"],
                ]}
              />
              <Text style={s.muted}>
                The model picks its most likely outcome in each game and does not stretch anything to reach a target.
                Bookmaker prices will differ from the model odds, so enter the real odds in the calculator.
              </Text>
              <Button label="Use in calculator" onPress={() => setMySlip(slip.legs)} />
            </Card>
          ))}

          <Card title="My slip and odds calculator">
            {mySlip.length === 0 ? (
              <Text style={s.muted}>Add markets from the match analysis, or load one of the AI slips.</Text>
            ) : (
              <>
                {tally.rows.map(({ leg, book }) => {
                  const edge = book !== null ? leg.prob * book - 1 : null;
                  return (
                    <View key={legKey(leg)} style={s.leg}>
                      <View style={s.flex}>
                        <Text style={s.bold}>{leg.fixture}</Text>
                        <Text style={s.text}>{leg.label}</Text>
                        {legBadge(leg)}
                        <Text style={s.muted}>
                          Model {pct(leg.prob)} · fair odds {leg.fair_odds}
                          {edge !== null && ` · ${edge >= 0 ? "value" : "no value"} (${edge >= 0 ? "+" : ""}${(edge * 100).toFixed(0)}%)`}
                        </Text>
                      </View>
                      <TextInput
                        style={[s.input, s.small]}
                        keyboardType="decimal-pad"
                        placeholder="Odds"
                        placeholderTextColor="#9ca3af"
                        value={odds[legKey(leg)] ?? ""}
                        onChangeText={(v) => setOdds((o) => ({ ...o, [legKey(leg)]: v }))}
                      />
                      <Pressable accessibilityLabel="Remove leg" hitSlop={12} onPress={() => setMySlip((list) => list.filter((l) => legKey(l) !== legKey(leg)))}>
                        <Text style={s.muted}>✕</Text>
                      </Pressable>
                    </View>
                  );
                })}
                <Stats
                  items={[
                    [pct(tally.prob), "Chance all legs win"],
                    [tally.fair.toFixed(2), "Model fair odds"],
                    [tally.bookOdds !== null ? tally.bookOdds.toFixed(2) : "–", "Bookmaker total odds"],
                    [tally.bookOdds !== null ? (tally.bookOdds * tally.amount).toFixed(0) : "–", "Return on stake"],
                  ]}
                />
                <View style={s.row}>
                  <Text style={s.text}>Stake (KSh)</Text>
                  <TextInput style={[s.input, s.small]} keyboardType="decimal-pad" value={stake} onChangeText={setStake} />
                  <Button label="Clear slip" onPress={() => setMySlip([])} />
                </View>
                <Text style={s.muted}>
                  Total odds multiply each leg’s odds. The chance of all legs winning also multiplies, and assumes the matches
                  are independent. Enter the real bookmaker odds to see the return and whether a leg has value.
                </Text>
              </>
            )}
          </Card>

          {metrics && (
            <Card title="Model report card">
              <Text style={s.muted}>Trained on {metrics.matches} matches. Tested on matches from {metrics.test_from} that the model never saw.</Text>
              <Table
                head={["Market", "Accuracy", "Simple guess", "Log loss", "Baseline", "Best confidence tier"]}
                widths={[150, 80, 100, 75, 75, 250]}
                rows={Object.values(metrics.markets).map((r) => {
                  const top = r.confidence[r.confidence.length - 1];
                  return [
                    r.label,
                    pct(r.accuracy),
                    pct(r.baseline_accuracy),
                    <Text style={r.log_loss < r.baseline_log_loss ? s.good : s.bad}>{r.log_loss.toFixed(3)}</Text>,
                    r.baseline_log_loss.toFixed(3),
                    top ? `${pct(top.hit_rate)} when ≥ ${pct(top.threshold)} sure (${top.matches} games)` : "–",
                  ];
                })}
              />
              <Text style={s.muted}>
                A market is only worth trusting where its log loss is lower than the baseline (shown green). Markets that fail
                this test are left out of the slips.
              </Text>
            </Card>
          )}

          <Card>
            <Pressable accessibilityRole="button" onPress={() => setDsOpen((v) => !v)}>
              <Text style={s.h2}>{dsOpen ? "▼" : "▶"} Dataset used for training</Text>
            </Pressable>
            {dsOpen && dsSummary && !dsSummary.available && <Text style={s.muted}>No dataset yet. Run python train.py first.</Text>}
            {dsOpen && dsSummary?.available && (
              <>
                <Text style={s.muted}>
                  {dsSummary.matches} matches from {dsSummary.from} to {dsSummary.to} · {dsSummary.with_corners} with corner data ·{" "}
                  {dsSummary.files.length} CSV files saved in Model/data
                </Text>
                <View style={s.chips}>
                  {[{ league: "", matches: 0 }, ...(dsSummary.leagues ?? [])].map((l) => (
                    <Pressable key={l.league || "all"} style={[s.chip, dsLeague === l.league && s.chipOn]} onPress={() => setDsLeague(l.league)}>
                      <Text style={[s.chipText, dsLeague === l.league && s.btnTextSolid]}>
                        {l.league ? `${l.league} (${l.matches})` : "All leagues"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Table
                  head={["Date", "League", "Home", "Score", "Away", "Corners", "Shots on target"]}
                  widths={[100, 120, 130, 60, 130, 75, 120]}
                  rows={dsRows.map((r) => [
                    String(r.Date),
                    String(r.League),
                    String(r.HomeTeam),
                    `${r.FTHG}–${r.FTAG}`,
                    String(r.AwayTeam),
                    r.HC !== null && r.AC !== null ? `${r.HC}–${r.AC}` : "–",
                    r.HST !== null && r.AST !== null ? `${r.HST}–${r.AST}` : "–",
                  ])}
                />
              </>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <TeamPicker
        visible={picking !== null}
        teams={teams}
        onPick={(name) => (picking === "home" ? setMHome(name) : setMAway(name))}
        onClose={() => setPicking(null)}
      />
    </SafeAreaView>
  );
}

const NAVY = "#1e3a8a";
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f6f7f9" },
  content: { padding: 14, gap: 14, width: "100%", maxWidth: 760, alignSelf: "center" },
  flex: { flex: 1 },
  pad: { padding: 16 },
  title: { color: NAVY, fontSize: 28, fontWeight: "800" },
  h2: { color: "#0f172a", fontSize: 18, fontWeight: "700" },
  text: { color: "#1f2937", fontSize: 14 },
  bold: { color: "#0f172a", fontSize: 14, fontWeight: "700" },
  muted: { color: "#64748b", fontSize: 13 },
  good: { color: "#15803d", fontSize: 14, fontWeight: "700" },
  bad: { color: "#b91c1c", fontSize: 14, fontWeight: "600" },
  errorBox: { color: "#991b1b", backgroundColor: "#fee2e2", padding: 12 },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, padding: 16, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  btn: { borderWidth: 1, borderColor: NAVY, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16, alignItems: "center" },
  btnSolid: { backgroundColor: NAVY },
  btnText: { color: NAVY, fontWeight: "600" },
  btnTextSolid: { color: "#fff" },
  disabled: { opacity: 0.5 },
  input: { color: "#111827", backgroundColor: "#fff", borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12 },
  small: { width: 80 },
  match: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderColor: "#eef0f3" },
  check: { color: NAVY, fontSize: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 18, paddingVertical: 7, paddingHorizontal: 12 },
  chipOn: { backgroundColor: NAVY, borderColor: NAVY },
  chipText: { color: "#1f2937", fontSize: 13 },
  fixture: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderColor: "#e5e7eb" },
  bar: { flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden" },
  leg: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderColor: "#eef0f3" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, flexBasis: "45%", backgroundColor: "#f6f7f9", borderRadius: 8, padding: 10 },
  statValue: { color: NAVY, fontSize: 18, fontWeight: "800" },
  tr: { flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: 1, borderColor: "#eef0f3" },
  th: { backgroundColor: "#f9fafb" },
  modalHead: { flexDirection: "row", gap: 8, padding: 12 },
  option: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: "#e5e7eb" },
});
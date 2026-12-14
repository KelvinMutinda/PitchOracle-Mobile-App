import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

// PitchOracle AI service. Set EXPO_PUBLIC_ORACLE_API in .env; on a real phone use your computer's IP, not localhost.
const API =
  process.env.EXPO_PUBLIC_ORACLE_API ??
  (Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000");

type Probs = { H: number; D: number; A: number };
type Market = { code: string; label: string; prob: number; fair_odds: number };
type Analysis = {
  home: string;
  away: string;
  probs: Probs;
  markets: Market[];
  best_pick: Market;
  expected_goals: { home: number; away: number; total: number };
  expected_corners: { total: number };
};
type Slip = {
  name: string;
  description: string;
  legs: (Market & { fixture: string })[];
  combined_prob: number;
  combined_fair_odds: number;
};
type MatchRow = {
  id: number;
  competition: string;
  kickoff: string;
  status: string;
  score: { home: number | null; away: number | null };
  home: string | null;
  away: string | null;
  analyzable: boolean;
};
type AnalyzeResponse = { fixtures: Analysis[]; slips: Slip[]; slips_note: string | null };
type Metrics = {
  matches: number;
  test_from: string;
  markets: Record<string, { label: string; accuracy: number; baseline_accuracy: number }>;
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const OPEN = ["SCHEDULED", "TIMED", "IN_PLAY", "PAUSED"];

const todayStr = (offset = 0, from?: string) => {
  const d = from ? new Date(`${from}T12:00:00`) : new Date();
  d.setDate(d.getDate() + offset);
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

export default function PitchOracleAnalytics() {
  const [date, setDate] = useState(todayStr());
  const [day, setDay] = useState<{ date: string; matches: MatchRow[] }>({ date: "", matches: [] });
  const [matchError, setMatchError] = useState("");
  const [result, setResult] = useState<{ key: string; data: AnalyzeResponse | null; error: string }>({
    key: "",
    data: null,
    error: "",
  });
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [retry, setRetry] = useState(0);

  // model accuracy figures
  useEffect(() => {
    request<Metrics>("/metrics").then(setMetrics).catch(() => setMetrics(null));
  }, [retry]);

  // matches for the chosen day; today's scores refresh every minute
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const r = await request<{ matches: MatchRow[] }>(`/matches?date=${date}`);
        if (cancelled) return;
        setDay({ date, matches: r.matches });
        setMatchError("");
      } catch (e) {
        if (!cancelled) setMatchError((e as Error).message);
      }
    };
    setMatchError("");
    void load();
    const id = date === todayStr() ? window.setInterval(() => void load(), 60_000) : undefined;
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [date, retry]);

  const matches = day.date === date ? day.matches : [];

  // Only changes when the list of fixtures changes, so score updates don't re-run the analysis
  const fixturesKey = JSON.stringify(
    matches
      .filter((m) => m.analyzable && m.home && m.away && OPEN.includes(m.status))
      .map((m) => ({ home: m.home, away: m.away }))
  );

  // AI analytics
  useEffect(() => {
    if (fixturesKey === "[]") return;
    let cancelled = false;
    setResult({ key: "", data: null, error: "" });
    request<AnalyzeResponse>("/analyze", { fixtures: JSON.parse(fixturesKey), slip_games: 8 })
      .then((data) => !cancelled && setResult({ key: fixturesKey, data, error: "" }))
      .catch((e: Error) => !cancelled && setResult({ key: fixturesKey, data: null, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [fixturesKey, retry]);

  const current = result.key === fixturesKey;
  const data = current ? result.data : null;
  const error = matchError || (current ? result.error : "");
  const loadingMatches = day.date !== date && !matchError;
  const analysing = fixturesKey !== "[]" && !current && !matchError;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>PitchOracle AI Analytics</Text>
      <Text style={styles.muted}>Model probabilities for the day’s matches. These are not guarantees.</Text>

      <View style={styles.row}>
        <Pressable style={styles.button} onPress={() => setDate(todayStr(-1, date))}>
          <Text style={styles.text}>‹ Previous</Text>
        </Pressable>
        <Text style={styles.heading}>{date}</Text>
        <Pressable style={styles.button} onPress={() => setDate(todayStr(1, date))}>
          <Text style={styles.text}>Next ›</Text>
        </Pressable>
      </View>
      <Pressable style={styles.button} onPress={() => setRetry((n) => n + 1)}>
        <Text style={styles.text}>Refresh</Text>
      </Pressable>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {loadingMatches && <Text style={styles.muted}>Loading matches…</Text>}
      {analysing && <Text style={styles.muted}>Analysing matches…</Text>}
      {!loadingMatches && !error && fixturesKey === "[]" && (
        <Text style={styles.muted}>No upcoming or live matches to analyse for this date.</Text>
      )}

      {data?.fixtures.map((a) => {
        const m = matches.find((x) => x.home === a.home && x.away === a.away);
        const live = m && (m.status === "IN_PLAY" || m.status === "PAUSED");
        return (
          <View key={`${a.home}-${a.away}`} style={styles.card}>
            <Text style={styles.heading}>{a.home} vs {a.away}</Text>
            {m && (
              <Text style={styles.muted}>
                {m.competition} ·{" "}
                {live
                  ? `Live ${m.score.home ?? "–"}–${m.score.away ?? "–"}`
                  : new Date(m.kickoff).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </Text>
            )}
            <View style={styles.bar}>
              <View style={{ flex: a.probs.H, backgroundColor: "#22c55e" }} />
              <View style={{ flex: a.probs.D, backgroundColor: "#64748b" }} />
              <View style={{ flex: a.probs.A, backgroundColor: "#3b82f6" }} />
            </View>
            <Text style={styles.text}>
              Home {pct(a.probs.H)} · Draw {pct(a.probs.D)} · Away {pct(a.probs.A)}
            </Text>
            <Text style={styles.text}>Best fit: {a.best_pick.label} ({pct(a.best_pick.prob)})</Text>
            <Text style={styles.muted}>
              Expected goals {a.expected_goals.home}–{a.expected_goals.away} · Expected corners {a.expected_corners.total}
            </Text>
            <View style={styles.chips}>
              {a.markets.slice(0, 8).map((market) => (
                <Text key={market.code} style={styles.chip}>
                  {market.label} · {pct(market.prob)}
                </Text>
              ))}
            </View>
          </View>
        );
      })}

      {!!data?.slips_note && <Text style={styles.muted}>{data.slips_note}</Text>}
      {data?.slips.map((s) => (
        <View key={s.name} style={styles.card}>
          <Text style={styles.heading}>{s.name}</Text>
          <Text style={styles.muted}>{s.description}</Text>
          {s.legs.map((leg) => (
            <Text key={`${leg.fixture}-${leg.code}`} style={styles.text}>
              {leg.fixture}: {leg.label} ({pct(leg.prob)})
            </Text>
          ))}
          <Text style={styles.muted}>
            Chance every leg wins: {pct(s.combined_prob)} · Model odds: {s.combined_fair_odds}
          </Text>
        </View>
      ))}

      {metrics && (
        <View style={styles.card}>
          <Text style={styles.heading}>How accurate is the model?</Text>
          <Text style={styles.muted}>
            Trained on {metrics.matches} matches, tested on matches from {metrics.test_from}.
          </Text>
          {Object.entries(metrics.markets).map(([key, r]) => (
            <Text key={key} style={styles.text}>
              {r.label}: {pct(r.accuracy)} (simple guess {pct(r.baseline_accuracy)})
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0f172a" },
  content: { padding: 16, gap: 12, width: "100%", maxWidth: 720, alignSelf: "center" },
  title: { color: "#f8fafc", fontSize: 24, fontWeight: "700" },
  heading: { color: "#f8fafc", fontSize: 17, fontWeight: "600" },
  text: { color: "#e2e8f0", fontSize: 14 },
  muted: { color: "#94a3b8", fontSize: 13 },
  error: { color: "#f87171", fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  button: { backgroundColor: "#334155", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, alignItems: "center" },
  card: { backgroundColor: "#1e293b", borderRadius: 12, padding: 14, gap: 8 },
  bar: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { color: "#e2e8f0", backgroundColor: "#334155", borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10, fontSize: 12 },
});
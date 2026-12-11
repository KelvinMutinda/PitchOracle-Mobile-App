// Sample data. Replace these with calls to your API once the backend exists.

export type Outcome = 'H' | 'D' | 'A'

export type Upcoming = {
  id: string
  league: string
  date: string
  time: string
  home: string
  away: string
  outcome: Outcome
  score: string
  confidence: number
}

export type Result = {
  id: string
  league: string
  date: string
  home: string
  away: string
  pred: { outcome: Outcome; h: number; a: number; confidence: number }
  actual: { h: number; a: number }
}

export type Pending = {
  id: string
  league: string
  date: string
  home: string
  away: string
  pred: { outcome: Outcome; confidence: number }
}

export const UPCOMING: Upcoming[] = [
  { id: 'u1', league: 'Premier League', date: 'Sat 12 Dec', time: '17:30', home: 'Manchester United', away: 'Everton', outcome: 'H', score: '2-1', confidence: 78 },
  { id: 'u2', league: 'La Liga', date: 'Sat 12 Dec', time: '20:00', home: 'Valencia', away: 'Real Betis', outcome: 'D', score: '1-1', confidence: 62 },
  { id: 'u3', league: 'Serie A', date: 'Sun 13 Dec', time: '19:45', home: 'AC Milan', away: 'Lazio', outcome: 'H', score: '2-0', confidence: 71 },
  { id: 'u4', league: 'Bundesliga', date: 'Sun 13 Dec', time: '18:30', home: 'RB Leipzig', away: 'Bayer Leverkusen', outcome: 'A', score: '1-2', confidence: 66 },
]

export const RESULTS: Result[] = [
  { id: 'r1', league: 'Premier League', date: '6 Dec', home: 'Arsenal', away: 'Chelsea', pred: { outcome: 'H', h: 2, a: 0, confidence: 78 }, actual: { h: 2, a: 1 } },
  { id: 'r2', league: 'Premier League', date: '6 Dec', home: 'Liverpool', away: 'Manchester City', pred: { outcome: 'H', h: 2, a: 1, confidence: 70 }, actual: { h: 1, a: 1 } },
  { id: 'r3', league: 'La Liga', date: '5 Dec', home: 'Real Madrid', away: 'Sevilla', pred: { outcome: 'H', h: 3, a: 0, confidence: 85 }, actual: { h: 3, a: 0 } },
  { id: 'r4', league: 'La Liga', date: '5 Dec', home: 'Barcelona', away: 'Atletico Madrid', pred: { outcome: 'H', h: 2, a: 0, confidence: 74 }, actual: { h: 1, a: 2 } },
  { id: 'r5', league: 'Serie A', date: '5 Dec', home: 'Inter', away: 'Torino', pred: { outcome: 'H', h: 2, a: 1, confidence: 80 }, actual: { h: 2, a: 0 } },
  { id: 'r6', league: 'Bundesliga', date: '4 Dec', home: 'Bayern Munich', away: 'Dortmund', pred: { outcome: 'H', h: 3, a: 1, confidence: 82 }, actual: { h: 4, a: 1 } },
  { id: 'r7', league: 'Ligue 1', date: '4 Dec', home: 'PSG', away: 'Marseille', pred: { outcome: 'D', h: 1, a: 1, confidence: 61 }, actual: { h: 2, a: 2 } },
  { id: 'r8', league: 'Premier League', date: '3 Dec', home: 'Tottenham', away: 'Newcastle', pred: { outcome: 'A', h: 0, a: 1, confidence: 66 }, actual: { h: 0, a: 1 } },
]

// Matches already played, waiting for the admin to enter the final score
export const PENDING: Pending[] = [
  { id: 'p1', league: 'Premier League', date: '9 Dec', home: 'Aston Villa', away: 'Brighton', pred: { outcome: 'H', confidence: 69 } },
  { id: 'p2', league: 'Serie A', date: '9 Dec', home: 'Napoli', away: 'Fiorentina', pred: { outcome: 'H', confidence: 73 } },
  { id: 'p3', league: 'La Liga', date: '10 Dec', home: 'Girona', away: 'Villarreal', pred: { outcome: 'D', confidence: 58 } },
]

/* ---------- helpers ---------- */

export const outcomeOf = (h: number, a: number): Outcome => (h > a ? 'H' : h < a ? 'A' : 'D')

export const isCorrect = (r: Result) => outcomeOf(r.actual.h, r.actual.a) === r.pred.outcome
export const isExact = (r: Result) => r.pred.h === r.actual.h && r.pred.a === r.actual.a

export const accuracy = (list: Result[]) =>
  list.length ? Math.round((list.filter(isCorrect).length / list.length) * 100) : 0

// consecutive correct predictions, starting from the most recent result
export const streak = (list: Result[]) => {
  let n = 0
  for (const r of list) {
    if (!isCorrect(r)) break
    n++
  }
  return n
}

export const pickLabel = (o: Outcome, home: string, away: string) =>
  o === 'H' ? `${home} to win` : o === 'A' ? `${away} to win` : 'Draw'
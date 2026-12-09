// elo de una temporada y modalidad: se repiten sus partidos en orden desde la base (t#803; no se guarda, así una
// corrección o un cambio de regla arreglan todo lo que vino después). la regla, en @pickleball/contracts (elo.ts).
// cacheado por temporada y modalidad hasta la siguiente escritura
import { ELO_BASE, matchElo, type EloPoint, type Format, type SideElo } from '@pickleball/contracts';
import { seasonMatches, type MatchRow } from '../queries/matches.js';

export interface SideOutcome extends SideElo {
  /** elo de cada jugador antes del partido. */
  before: number[];
}

export interface MatchOutcome {
  multiplier: number;
  sides: [SideOutcome, SideOutcome];
}

export interface SeasonReplay {
  matches: MatchRow[];
  ratings: Map<number, number>;
  outcomes: Map<number, MatchOutcome>;
  /** elo de cada jugador tras cada uno de sus partidos, con el partido que lo movió. */
  series: Map<number, EloPoint[]>;
}

const cache = new Map<string, SeasonReplay>();

function replay(rows: MatchRow[]): SeasonReplay {
  const ratings = new Map<number, number>();
  const outcomes = new Map<number, MatchOutcome>();
  const series = new Map<number, EloPoint[]>();
  const ratingOf = (id: number): number => ratings.get(id) ?? ELO_BASE;
  rows.forEach((m) => {
    const sides = [m.side1, m.side2];
    const before = sides.map((ids) => ids.map(ratingOf));
    const elo = matchElo(before[0]!, before[1]!, m.score1, m.score2);
    outcomes.set(m.id, {
      multiplier: elo.multiplier,
      sides: [
        { ...elo.sides[0], before: before[0]! },
        { ...elo.sides[1], before: before[1]! },
      ],
    });
    sides.forEach((ids, s) =>
      ids.forEach((id, i) => {
        const next = before[s]![i]! + elo.sides[s]!.deltas[i]!;
        ratings.set(id, next);
        series.set(id, [...(series.get(id) ?? []), { rating: next, matchId: m.id }]);
      }),
    );
  });
  return { matches: rows, ratings, outcomes, series };
}

/** la temporada repetida para esa modalidad. */
export function seasonReplay(season: string, format: Format): SeasonReplay {
  const key = `${season}:${format}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const fresh = replay(seasonMatches(season, format));
  cache.set(key, fresh);
  return fresh;
}

/** cuánto movió un partido el elo de uno de sus jugadores (0 si no jugó). */
export function playerDelta(match: MatchRow, outcome: MatchOutcome | undefined, playerId: number): number {
  const side = match.side1.includes(playerId) ? 0 : 1;
  const index = (side === 0 ? match.side1 : match.side2).indexOf(playerId);
  return index < 0 ? 0 : (outcome?.sides[side].deltas[index] ?? 0);
}

/** tras crear, corregir o borrar un partido. */
export function invalidateRatings(): void {
  cache.clear();
}

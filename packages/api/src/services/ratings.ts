// elo de una temporada y modalidad: se repiten sus partidos en orden desde la base (t#803; no se guarda, así una
// corrección arregla todo lo que vino después). cacheado por temporada y modalidad hasta la siguiente escritura
import { ELO_BASE, eloDelta, expectedScore, teamRating, type Format } from '@pickleball/contracts';
import { seasonMatches, type MatchRow } from '../queries/matches.js';

export interface MatchOutcome {
  /** cambio de cada jugador del lado 1; el lado 2 recibe el opuesto. */
  delta: number;
  /** probabilidad de ganar que tenía el lado 1. */
  expected: number;
}

export interface SeasonReplay {
  matches: MatchRow[];
  ratings: Map<number, number>;
  outcomes: Map<number, MatchOutcome>;
  /** elo de cada jugador tras cada uno de sus partidos. */
  series: Map<number, number[]>;
}

const cache = new Map<string, SeasonReplay>();

function replay(rows: MatchRow[]): SeasonReplay {
  const ratings = new Map<number, number>();
  const outcomes = new Map<number, MatchOutcome>();
  const series = new Map<number, number[]>();
  const ratingOf = (id: number): number => ratings.get(id) ?? ELO_BASE;
  const apply = (ids: number[], delta: number): void =>
    ids.forEach((id) => {
      const next = ratingOf(id) + delta;
      ratings.set(id, next);
      series.set(id, [...(series.get(id) ?? []), next]);
    });
  rows.forEach((m) => {
    const [r1, r2] = [teamRating(m.side1.map(ratingOf)), teamRating(m.side2.map(ratingOf))];
    const delta = eloDelta(r1, r2, m.score1, m.score2);
    outcomes.set(m.id, { delta, expected: expectedScore(r1, r2) });
    apply(m.side1, delta);
    apply(m.side2, -delta);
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

/** tras crear, corregir o borrar un partido. */
export function invalidateRatings(): void {
  cache.clear();
}

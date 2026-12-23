// elo de una temporada y modalidad: se repiten sus partidos en orden desde la base (t#803; no se guarda, así una
// corrección o un cambio de regla arreglan todo lo que vino después). la regla, en @pickleball/contracts (elo.ts).
// tras cada partido queda la tabla (elo y victorias de quien ya ha jugado), de la que salen los puestos. al acabar cada
// día con partidos, quien estaba en la tabla y no jugó suma una ausencia (absencePenalty, juan 23/12): un día cuenta
// cuando ya ha pasado, así que quien llega tarde ese mismo día no pierde nada y la repetición depende del día de hoy.
// cacheado por temporada y modalidad hasta la siguiente escritura o el cambio de día
import { absencePenalty, dayOf, ELO_BASE, matchElo, type EloPoint, type Format, type SideElo } from '@pickleball/contracts';
import { seasonMatches, type MatchRow } from '../queries/matches.js';

export interface SideOutcome extends SideElo {
  /** elo de cada jugador antes del partido. */
  before: number[];
}

export interface MatchOutcome {
  multiplier: number;
  sides: [SideOutcome, SideOutcome];
}

/** un jugador en la tabla de la temporada: lo que ordena la clasificación (el nombre lo pone quien la ordena). */
export interface TableEntry {
  id: number;
  rating: number;
  wins: number;
}

export interface SeasonReplay {
  matches: MatchRow[];
  outcomes: Map<number, MatchOutcome>;
  /** la tabla justo antes de cada partido (con las ausencias de los días ya acabados), por id de partido. */
  openings: Map<number, TableEntry[]>;
  /** la tabla tras cada partido, por id de partido. */
  tables: Map<number, TableEntry[]>;
  /** la tabla al acabar cada día con partidos (YYYY-MM-DD de madrid), con sus ausencias si ya ha pasado. */
  closings: Map<string, TableEntry[]>;
  /** la tabla de ahora: la del último día. */
  final: TableEntry[];
  /** los partidos de cada día (YYYY-MM-DD de madrid), en orden. */
  days: Map<string, MatchRow[]>;
  /** elo de cada jugador tras cada uno de sus partidos y de sus días sin jugar que costaron elo. */
  series: Map<number, EloPoint[]>;
}

const cache = new Map<string, { today: string; replay: SeasonReplay }>();

function replay(rows: MatchRow[], today: string): SeasonReplay {
  const ratings = new Map<number, number>();
  const wins = new Map<number, number>();
  const missed = new Map<number, number>();
  const outcomes = new Map<number, MatchOutcome>();
  const openings = new Map<number, TableEntry[]>();
  const tables = new Map<number, TableEntry[]>();
  const closings = new Map<string, TableEntry[]>();
  const series = new Map<number, EloPoint[]>();
  const ratingOf = (id: number): number => ratings.get(id) ?? ELO_BASE;
  const table = (): TableEntry[] => [...ratings].map(([id, rating]) => ({ id, rating, wins: wins.get(id) ?? 0 }));
  const addPoint = (id: number, point: EloPoint) => series.set(id, [...(series.get(id) ?? []), point]);
  const play = (m: MatchRow) => {
    openings.set(m.id, table());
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
        addPoint(id, { rating: next, matchId: m.id });
      }),
    );
    (m.score1 > m.score2 ? m.side1 : m.side2).forEach((id) => wins.set(id, (wins.get(id) ?? 0) + 1));
    tables.set(m.id, table());
  };
  // los partidos vienen en orden: cada día es un tramo seguido
  const days = rows.reduce((acc, m) => {
    const day = dayOf(m.playedAt);
    return acc.set(day, [...(acc.get(day) ?? []), m]);
  }, new Map<string, MatchRow[]>());
  days.forEach((played, day) => {
    played.forEach(play);
    if (day < today) {
      const present = new Set(played.flatMap((m) => [...m.side1, ...m.side2]));
      [...ratings.keys()].forEach((id) => {
        const streak = present.has(id) ? 0 : (missed.get(id) ?? 0) + 1;
        missed.set(id, streak);
        const penalty = absencePenalty(streak);
        if (!penalty) return;
        ratings.set(id, ratingOf(id) - penalty);
        addPoint(id, { rating: ratingOf(id), matchId: null, absentAt: played.at(-1)!.playedAt });
      });
    }
    closings.set(day, table());
  });
  return { matches: rows, outcomes, openings, tables, closings, final: [...closings.values()].at(-1) ?? [], days, series };
}

/** la temporada repetida para esa modalidad, con los días acabados hasta `now`. */
export function seasonReplay(season: string, format: Format, now = Date.now()): SeasonReplay {
  const key = `${season}:${format}`;
  const today = dayOf(now);
  const cached = cache.get(key);
  if (cached?.today === today) return cached.replay;
  const fresh = replay(seasonMatches(season, format), today);
  cache.set(key, { today, replay: fresh });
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

// partidos con sus jugadores: lectura por temporada y escrituras en una transacción
import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { seasonOf, type Format, type Scoring } from '@pickleball/contracts';
import { getDb } from '../db/connection.js';
import { matchPlayers, matches, type Match } from '../db/schema.js';
import { SIDE } from '../constants.js';

export interface MatchRow extends Match {
  side1: number[];
  side2: number[];
}

export interface MatchWrite {
  format: Format;
  scoring: Scoring;
  playedAt: number;
  side1: readonly number[];
  side2: readonly number[];
  score1: number;
  score2: number;
}

function withPlayers(rows: Match[]): MatchRow[] {
  const ids = rows.map((r) => r.id);
  const links = ids.length
    ? getDb().select().from(matchPlayers).where(inArray(matchPlayers.matchId, ids)).all()
    : [];
  const sideOf = (matchId: number, side: number): number[] =>
    links.filter((l) => l.matchId === matchId && l.side === side).map((l) => l.playerId);
  return rows.map((r) => ({ ...r, side1: sideOf(r.id, SIDE.one), side2: sideOf(r.id, SIDE.two) }));
}

/** partidos de una temporada en el orden en que se jugaron; con `format`, solo los de esa modalidad. */
export function seasonMatches(season: string, format?: Format): MatchRow[] {
  const where = format ? and(eq(matches.season, season), eq(matches.format, format)) : eq(matches.season, season);
  return withPlayers(getDb().select().from(matches).where(where).orderBy(asc(matches.playedAt), asc(matches.id)).all());
}

export function matchById(id: number): MatchRow | null {
  const row = getDb().select().from(matches).where(eq(matches.id, id)).get();
  return row ? withPlayers([row])[0]! : null;
}

/** temporadas con partidos y cuántos tiene cada una, la más reciente primero. */
export const seasonCounts = (): { season: string; count: number }[] =>
  getDb()
    .select({ season: matches.season, count: count() })
    .from(matches)
    .groupBy(matches.season)
    .orderBy(desc(matches.season))
    .all();

const playerLinks = (matchId: number, m: MatchWrite) => [
  ...m.side1.map((playerId) => ({ matchId, playerId, side: SIDE.one })),
  ...m.side2.map((playerId) => ({ matchId, playerId, side: SIDE.two })),
];

const matchColumns = (m: MatchWrite, now: number) => ({
  format: m.format,
  scoring: m.scoring,
  season: seasonOf(m.playedAt),
  playedAt: m.playedAt,
  score1: m.score1,
  score2: m.score2,
  updatedAt: now,
});

export function insertMatch(m: MatchWrite, recordedBy: number): number {
  return getDb().transaction((tx) => {
    const now = Date.now();
    const { id } = tx.insert(matches).values({ ...matchColumns(m, now), recordedBy, createdAt: now }).returning({ id: matches.id }).get();
    tx.insert(matchPlayers).values(playerLinks(id, m)).run();
    return id;
  });
}

export function updateMatch(id: number, m: MatchWrite): void {
  getDb().transaction((tx) => {
    tx.update(matches).set(matchColumns(m, Date.now())).where(eq(matches.id, id)).run();
    tx.delete(matchPlayers).where(eq(matchPlayers.matchId, id)).run();
    tx.insert(matchPlayers).values(playerLinks(id, m)).run();
  });
}

export function deleteMatch(id: number): void {
  getDb().delete(matches).where(eq(matches.id, id)).run();
}

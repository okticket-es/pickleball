// jugadores: lectura, alta y vínculo con su cuenta de google
import { and, asc, count, eq, gte, inArray, ne } from 'drizzle-orm';
import { dayOf, initialsOf, shortName, type PlayerDto } from '@pickleball/contracts';
import { getDb } from '../db/connection.js';
import { matches, matchPlayers, players, type Player } from '../db/schema.js';
import { DAY_MS } from '../constants.js';

// un día de madrid empieza como mucho 25 h antes de ahora (el del cambio de hora): con dos días de margen se lee poco y
// dayOf decide
const TODAY_LOOKBACK_MS = 2 * DAY_MS;

/** lo que la web enseña de un jugador. */
export const toPlayerDto = (p: Player): PlayerDto => ({
  id: p.id,
  name: p.name,
  shortName: shortName(p.name),
  initials: initialsOf(p.name),
  picture: p.picture,
});

/** todos, por nombre (son decenas: la web los tiene enteros para elegir). */
export const listPlayers = (): Player[] => getDb().select().from(players).orderBy(asc(players.name)).all();

/** partidos de hoy (día de madrid, cualquier modalidad) de cada jugador que ha jugado. */
function playedToday(now: number): Map<number, number> {
  const today = dayOf(now);
  return getDb()
    .select({ id: matchPlayers.playerId, playedAt: matches.playedAt })
    .from(matchPlayers)
    .innerJoin(matches, eq(matches.id, matchPlayers.matchId))
    .where(gte(matches.playedAt, now - TODAY_LOOKBACK_MS))
    .all()
    .filter((r) => dayOf(r.playedAt) === today)
    .reduce((acc, r) => acc.set(r.id, (acc.get(r.id) ?? 0) + 1), new Map<number, number>());
}

/**
 * todos los jugadores para elegir en un partido: quien pregunta primero y luego los que más partidos han compartido con
 * él (de compañero o de rival), el resto por nombre. cada uno con sus partidos de hoy, para el sorteo.
 */
export function rosterFor(playerId: number, now = Date.now()): { player: Player; together: number; playedToday: number }[] {
  const db = getDb();
  const own = db.select({ matchId: matchPlayers.matchId }).from(matchPlayers).where(eq(matchPlayers.playerId, playerId));
  const shared = db
    .select({ id: matchPlayers.playerId, together: count() })
    .from(matchPlayers)
    .where(and(inArray(matchPlayers.matchId, own), ne(matchPlayers.playerId, playerId)))
    .groupBy(matchPlayers.playerId)
    .all();
  const counts = new Map(shared.map((r) => [r.id, r.together]));
  const today = playedToday(now);
  const self = (p: Player) => Number(p.id !== playerId);
  return listPlayers()
    .map((player) => ({ player, together: counts.get(player.id) ?? 0, playedToday: today.get(player.id) ?? 0 }))
    .sort((a, b) => self(a.player) - self(b.player) || b.together - a.together || a.player.name.localeCompare(b.player.name));
}

export const playerById = (id: number): Player | null =>
  getDb().select().from(players).where(eq(players.id, id)).get() ?? null;

export const playerByEmail = (email: string): Player | null =>
  getDb().select().from(players).where(eq(players.email, email.toLowerCase())).get() ?? null;

export const playerBySub = (sub: string): Player | null =>
  getDb().select().from(players).where(eq(players.oidcSub, sub)).get() ?? null;

/** cuántos de esos ids existen (para validar un partido). */
export const countPlayers = (ids: readonly number[]): number =>
  ids.length ? getDb().select({ id: players.id }).from(players).where(inArray(players.id, [...ids])).all().length : 0;

export function insertPlayer(values: { email: string; name: string; oidcSub?: string; picture?: string | null }): Player {
  return getDb()
    .insert(players)
    .values({ ...values, email: values.email.toLowerCase(), createdAt: Date.now() })
    .returning()
    .get();
}

/** vincula (o refresca) la cuenta de google de un jugador: sub, nombre y foto. */
export function linkPlayer(id: number, values: { oidcSub: string; name: string; picture: string | null }): Player {
  return getDb().update(players).set(values).where(eq(players.id, id)).returning().get();
}

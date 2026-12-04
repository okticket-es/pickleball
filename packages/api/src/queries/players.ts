// jugadores: lectura, alta y vínculo con su cuenta de google
import { asc, eq, inArray } from 'drizzle-orm';
import { initialsOf, shortName, type PlayerDto } from '@pickleball/contracts';
import { getDb } from '../db/connection.js';
import { players, type Player } from '../db/schema.js';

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

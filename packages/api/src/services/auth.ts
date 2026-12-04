// sesiones (servicio compartido de @platform/auth) y el alta del jugador al entrar con google
import { eq } from 'drizzle-orm';
import { createSessionService } from '@platform/auth';
import type { PlayerDto } from '@pickleball/contracts';
import { getDb } from '../db/connection.js';
import { authSessions, players } from '../db/schema.js';
import { insertPlayer, linkPlayer, playerByEmail, playerBySub, toPlayerDto } from '../queries/players.js';
import { SESSION_TTL_MS } from '../constants.js';

const sessions = createSessionService<PlayerDto, number>({
  getDb,
  table: authSessions,
  ttlMs: SESSION_TTL_MS,
  sliding: true,
  resolveUser: (id) => {
    const row = getDb().select().from(players).where(eq(players.id, id)).get();
    return row ? toPlayerDto(row) : null;
  },
});

export const createSession = sessions.createSession;
export const validateSession = sessions.validateSession;
export const deleteSession = sessions.deleteSession;
export const cleanupExpiredSessions = sessions.cleanupExpiredSessions;

/**
 * el jugador de una cuenta de google: por su sub; si no, el que alguien dio de alta con ese email (se vincula al
 * entrar); si no, uno nuevo. el nombre y la foto se refrescan con los de google en cada entrada.
 */
export function playerForGoogle(claims: { sub: string; email: string; name: string | null; picture: string | null }) {
  const name = claims.name?.trim() || claims.email.split('@')[0]!;
  const existing = playerBySub(claims.sub) ?? playerByEmail(claims.email);
  return existing
    ? linkPlayer(existing.id, { oidcSub: claims.sub, name, picture: claims.picture })
    : insertPlayer({ email: claims.email, name, oidcSub: claims.sub, picture: claims.picture });
}

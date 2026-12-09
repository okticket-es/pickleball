// partidos: los de una temporada (por modalidad o jugador, si se pide), y alta, corrección y borrado (las reglas, en services/match-writes)
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { FORMATS } from '@pickleball/contracts';
import { createMatch, editMatch, MatchWriteError, removeMatch, WRITE_ERROR } from '../services/match-writes.js';
import { seasonMatchList } from '../services/season-stats.js';
import { idParam, seasonQuery } from './params.js';

// sin modalidad, las dos (el formulario de corrección busca un partido sin saberla)
const listQuery = z.object({ season: seasonQuery, format: z.enum(FORMATS).optional(), player: idParam.optional() });
import type { AppEnv } from '../app-env.js';

const playerIds = z.array(z.number().int().positive()).min(1).max(2);
const matchBody = z.object({
  format: z.enum(FORMATS),
  playedAt: z.number().int().positive().optional(),
  side1: playerIds,
  side2: playerIds,
  score1: z.number().int().min(0),
  score2: z.number().int().min(0),
});

const STATUS = { [WRITE_ERROR.notFound]: 404, [WRITE_ERROR.forbidden]: 403 } as const;

function writeFailed(c: Context<AppEnv>, err: unknown) {
  if (!(err instanceof MatchWriteError)) throw err;
  return c.json({ error: err.code }, (STATUS as Record<string, 403 | 404>)[err.code] ?? 400);
}

const matches = new Hono<AppEnv>();

matches.get('/', (c) => {
  const query = listQuery.safeParse({ season: c.req.query('season'), format: c.req.query('format'), player: c.req.query('player') });
  if (!query.success) return c.json({ error: 'invalid_query' }, 400);
  const { season, format, player } = query.data;
  return c.json(seasonMatchList(season, c.get('player').id, { format, playerId: player }));
});

matches.post('/', async (c) => {
  const body = matchBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: 'invalid_match' }, 400);
  try {
    return c.json({ id: createMatch(body.data, c.get('player').id) }, 201);
  } catch (err) {
    return writeFailed(c, err);
  }
});

matches.put('/:id', async (c) => {
  const id = idParam.safeParse(c.req.param('id'));
  const body = matchBody.safeParse(await c.req.json().catch(() => null));
  if (!id.success || !body.success) return c.json({ error: 'invalid_match' }, 400);
  try {
    editMatch(id.data, body.data, c.get('player').id);
    return c.json({ ok: true });
  } catch (err) {
    return writeFailed(c, err);
  }
});

matches.delete('/:id', (c) => {
  const id = idParam.safeParse(c.req.param('id'));
  if (!id.success) return c.json({ error: 'invalid_match' }, 400);
  try {
    removeMatch(id.data, c.get('player').id);
    return c.json({ ok: true });
  } catch (err) {
    return writeFailed(c, err);
  }
});

export default matches;

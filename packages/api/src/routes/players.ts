// jugadores: la lista para elegir (los habituales primero), el alta de un compañero que aún no ha entrado y el perfil de temporada
import { Hono } from 'hono';
import { z } from 'zod';
import { insertPlayer, playerByEmail, rosterFor, toPlayerDto } from '../queries/players.js';
import { profile } from '../services/season-stats.js';
import { formatQuery, idParam, seasonQuery } from './params.js';
import { ALLOWED_EMAIL_DOMAIN } from '../constants.js';
import type { AppEnv } from '../app-env.js';

const newPlayer = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().refine((e) => e.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)),
});

const players = new Hono<AppEnv>();

players.get('/', (c) =>
  c.json(rosterFor(c.get('player').id).map(({ player, ...counts }) => ({ ...toPlayerDto(player), ...counts }))),
);

players.post('/', async (c) => {
  const body = newPlayer.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: 'invalid_player' }, 400);
  if (playerByEmail(body.data.email)) return c.json({ error: 'player_exists' }, 409);
  return c.json({ ...toPlayerDto(insertPlayer(body.data)), together: 0, playedToday: 0 }, 201);
});

players.get('/:id/profile', (c) => {
  const id = idParam.safeParse(c.req.param('id'));
  const season = seasonQuery.safeParse(c.req.query('season'));
  const format = formatQuery.safeParse(c.req.query('format'));
  if (!id.success || !season.success || !format.success) return c.json({ error: 'invalid_query' }, 400);
  const dto = profile(id.data, season.data, format.data);
  return dto ? c.json(dto) : c.json({ error: 'not_found' }, 404);
});

export default players;

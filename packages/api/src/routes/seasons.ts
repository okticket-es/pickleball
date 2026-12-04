// clasificación de una temporada y la lista de temporadas con su podio
import { Hono } from 'hono';
import { seasonsOverview, standings } from '../services/season-stats.js';
import { formatQuery, seasonQuery } from './params.js';
import type { AppEnv } from '../app-env.js';

const seasons = new Hono<AppEnv>();

seasons.get('/', (c) => c.json(seasonsOverview()));

seasons.get('/standings', (c) => {
  const season = seasonQuery.safeParse(c.req.query('season'));
  const format = formatQuery.safeParse(c.req.query('format'));
  if (!season.success || !format.success) return c.json({ error: 'invalid_query' }, 400);
  return c.json(standings(season.data, format.data));
});

export default seasons;

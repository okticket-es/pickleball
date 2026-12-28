// clasificación de una temporada, su evolución partido a partido, sus récords y la lista de temporadas con su podio
import { Hono, type Context } from 'hono';
import { rankTimeline, seasonsOverview, standings } from '../services/season-stats.js';
import { leagueRecords } from '../services/records.js';
import { formatQuery, seasonQuery } from './params.js';
import type { AppEnv } from '../app-env.js';

const seasons = new Hono<AppEnv>();

seasons.get('/', (c) => c.json(seasonsOverview()));

const tableQuery = (c: Context<AppEnv>) => {
  const season = seasonQuery.safeParse(c.req.query('season'));
  const format = formatQuery.safeParse(c.req.query('format'));
  return season.success && format.success ? { season: season.data, format: format.data } : null;
};

seasons.get('/standings', (c) => {
  const q = tableQuery(c);
  return q ? c.json(standings(q.season, q.format)) : c.json({ error: 'invalid_query' }, 400);
});

seasons.get('/timeline', (c) => {
  const q = tableQuery(c);
  return q ? c.json(rankTimeline(q.season, q.format)) : c.json({ error: 'invalid_query' }, 400);
});

seasons.get('/records', (c) => {
  const q = tableQuery(c);
  return q ? c.json(leagueRecords(q.season, q.format)) : c.json({ error: 'invalid_query' }, 400);
});

export default seasons;

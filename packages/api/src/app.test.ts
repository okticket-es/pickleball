// la api de punta a punta sobre una base temporal: sesión, reglas de partido, elo repetido, permisos y perfil
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Hono } from 'hono';
import {
  ABSENCE_GRACE_DAYS,
  ABSENCE_PENALTY,
  seasonOf,
  type MatchDto,
  type ProfileDto,
  type RankTimelineDto,
  type RecordsDto,
  type RosterPlayerDto,
  type SeasonDto,
  type StandingsDto,
} from '@pickleball/contracts';
import type { AppEnv } from './app-env.js';
import { DAY_MS } from './constants.js';

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), 'pickleball-')), 'test.db');

let app: Hono<AppEnv>;
const cookies: string[] = [];

before(async () => {
  app = (await import('./app.js')).default;
  const { insertPlayer } = await import('./queries/players.js');
  const { createSession } = await import('./services/auth.js');
  const { SESSION_COOKIE_NAME } = await import('./constants.js');
  ['Lucía Pérez', 'Juan Mier', 'Carlos Ruiz', 'Marta Gil', 'Pablo Sanz'].forEach((name, i) => {
    const player = insertPlayer({ email: `p${i + 1}@okticket.es`, name });
    cookies.push(`${SESSION_COOKIE_NAME}=${createSession(player.id).token}`);
  });
});

const call = (path: string, as = 0, init: RequestInit = {}) =>
  app.request(path, { ...init, headers: { cookie: cookies[as]!, 'content-type': 'application/json', ...init.headers } });
const json = async <T>(res: Response | Promise<Response>): Promise<T> => (await res).json() as Promise<T>;
const post = (path: string, body: unknown, as = 0) => call(path, as, { method: 'POST', body: JSON.stringify(body) });
const DOUBLES = { format: 'doubles', side1: [1, 2], side2: [3, 4], score1: 7, score2: 4 };

test('sin sesión solo responden la salud y la entrada', async () => {
  assert.equal((await app.request('/api/health')).status, 200);
  assert.equal((await app.request('/api/matches')).status, 401);
});

test('las reglas del partido se aplican en la api', async () => {
  const errors = await Promise.all([
    post('/api/matches', { ...DOUBLES, score2: 6 }),
    post('/api/matches', { ...DOUBLES, side2: [3, 1] }),
    post('/api/matches', { ...DOUBLES, side2: [3, 99] }),
  ]);
  assert.deepEqual(await Promise.all(errors.map((r) => r.json())), [
    { error: 'score' },
    { error: 'repeated_player' },
    { error: 'unknown_player' },
  ]);
});

test('un partido mueve el elo según el margen y se puede corregir y borrar', async () => {
  const created = await post('/api/matches', DOUBLES);
  assert.equal(created.status, 201);
  const { id } = await json<{ id: number }>(created);

  const table = await json<StandingsDto>(call('/api/seasons/standings?format=doubles'));
  assert.deepEqual(table.rows.map((r) => [r.player.shortName, r.rating, r.wins, r.losses]), [
    ['Juan M.', 1040, 1, 0],
    ['Lucía P.', 1040, 1, 0],
    ['Carlos R.', 960, 0, 1],
    ['Marta G.', 960, 0, 1],
  ]);

  const [match] = await json<MatchDto[]>(call('/api/matches'));
  // 7–4 entre iguales: 64 × ln(4)/ln(3) × (1 − 0,5) ≈ 40 cada uno
  assert.deepEqual(match!.sides.map((s) => s.deltas), [[40, 40], [-40, -40]]);
  assert.deepEqual(match!.sides.map((s) => s.expected), [[0.5, 0.5], [0.5, 0.5]]);
  assert.equal(match!.canEdit, true);
  const singles = await post('/api/matches', { format: 'singles', side1: [5], side2: [1], score1: 7, score2: 2 });
  assert.equal(singles.status, 201);
  const byFormat = await json<MatchDto[]>(call('/api/matches?format=doubles'));
  assert.deepEqual(byFormat.map((m) => m.format), ['doubles']);
  const byPlayer = await json<MatchDto[]>(call('/api/matches?player=5'));
  assert.deepEqual(byPlayer.map((m) => m.format), ['singles']);
  assert.equal((await json<MatchDto[]>(call('/api/matches'))).length, 2);
  assert.equal((await call('/api/matches?format=tennis')).status, 400);
  assert.equal((await call(`/api/matches/${(await json<{ id: number }>(singles)).id}`, 0, { method: 'DELETE' })).status, 200);

  const outsider = await json<MatchDto[]>(call('/api/matches', 4));
  assert.equal(outsider[0]!.canEdit, false);

  assert.equal((await call(`/api/matches/${id}`, 4, { method: 'PUT', body: JSON.stringify(DOUBLES) })).status, 403);
  const fixed = await call(`/api/matches/${id}`, 2, { method: 'PUT', body: JSON.stringify({ ...DOUBLES, score1: 4, score2: 7 }) });
  assert.equal(fixed.status, 200);
  const after = await json<StandingsDto>(call('/api/seasons/standings'));
  assert.equal(after.rows[0]!.player.shortName, 'Carlos R.');

  const roster = await json<RosterPlayerDto[]>(call('/api/players', 2));
  assert.deepEqual(roster.map((p) => [p.shortName, p.together]).slice(0, 4), [
    ['Carlos R.', 0],
    ['Juan M.', 1],
    ['Lucía P.', 1],
    ['Marta G.', 1],
  ]);
  assert.equal(roster.at(-1)!.together, 0);

  const profile = await json<ProfileDto>(call('/api/players/3/profile'));
  assert.equal(profile.rank, 1);
  assert.deepEqual(profile.series, [
    { rating: 1000, matchId: null },
    { rating: 1040, matchId: id },
  ]);
  assert.deepEqual(profile.partners.map((p) => [p.player.shortName, p.wins, p.delta]), [['Marta G.', 1, 40]]);
  assert.deepEqual(profile.headToHead.map((h) => h.last), [
    { won: true, own: 7, opponent: 4, playedAt: profile.headToHead[0]!.last.playedAt },
    { won: true, own: 7, opponent: 4, playedAt: profile.headToHead[1]!.last.playedAt },
  ]);

  const seasons = await json<SeasonDto[]>(call('/api/seasons'));
  assert.equal(seasons[0]!.current, true);
  assert.equal(seasons[0]!.podium.doubles.length, 3);

  assert.equal((await call(`/api/matches/${id}`, 0, { method: 'DELETE' })).status, 200);
  assert.equal((await json<StandingsDto>(call('/api/seasons/standings'))).rows.length, 0);
});

test('cada partido dice el puesto de antes y de después, y la evolución da la tabla al acabar cada día', async () => {
  const singles = (side1: number, side2: number, score2: number) =>
    json<{ id: number }>(post('/api/matches', { format: 'singles', side1: [side1], side2: [side2], score1: 7, score2 }));
  const first = await singles(1, 2, 4);
  // el 3 entra arrasando al líder: él sube al 1.º, el 1 baja al 2.º y el 2 baja al 3.º sin jugar
  const second = await singles(3, 1, 0);

  const [latest, earlier] = await json<MatchDto[]>(call('/api/matches?format=singles'));
  assert.deepEqual(
    latest!.sides.map((s) => [s.rankBefore, s.rankAfter]),
    [[[null], [1]], [[1], [2]]],
  );
  assert.deepEqual(
    earlier!.sides.map((s) => [s.rankBefore, s.rankAfter]),
    [[[null], [1]], [[null], [2]]],
  );

  // los dos partidos son de hoy: un solo día, con la tabla tras el último
  const timeline = await json<RankTimelineDto>(call('/api/seasons/timeline?format=singles'));
  assert.deepEqual(timeline.steps.map((s) => [s.matches, s.ranks]), [[2, { 3: 1, 1: 2, 2: 3 }]]);
  // el elo movido del día es la suma sin signo de los cambios de todos sus partidos
  const dayMatches = await json<MatchDto[]>(call('/api/matches?format=singles'));
  const deltas = dayMatches.flatMap((m) => m.sides.flatMap((s) => s.deltas));
  assert.ok(deltas.some((d) => d < 0));
  assert.equal(timeline.steps[0]!.eloMoved, deltas.reduce((sum, d) => sum + Math.abs(d), 0));
  const table = await json<StandingsDto>(call('/api/seasons/standings?format=singles'));
  assert.deepEqual(
    table.rows.map((r) => [r.player.id, r.rank]),
    Object.entries(timeline.steps.at(-1)!.ranks).map(([id, rank]) => [Number(id), rank]).sort((a, b) => a[1]! - b[1]!),
  );
  assert.equal(timeline.players.length, 3);

  await Promise.all([first, second].map(({ id }) => call(`/api/matches/${id}`, 0, { method: 'DELETE' })));
});

test('el cambio de cada fila de la clasificación es el de hoy: lo de otros días no cuenta y quien no jugó hoy no lleva', async () => {
  const singles = (side1: number, side2: number, score2: number, playedAt: number) =>
    json<{ id: number }>(post('/api/matches', { format: 'singles', side1: [side1], side2: [side2], score1: 7, score2, playedAt }));
  const now = Date.now();
  const created = [await singles(1, 2, 4, now - DAY_MS), await singles(1, 3, 0, now - 2), await singles(2, 1, 5, now - 1)];
  const [, ...todays] = created.map(({ id }) => id);

  // lo que espera cada fila: la suma de sus cambios en los partidos de hoy (ayer puede ser otra temporada si hoy es día 1)
  const matches = await json<MatchDto[]>(call('/api/matches?format=singles'));
  const expected = new Map<number, number>();
  matches
    .filter((m) => todays.includes(m.id))
    .flatMap((m) => m.sides.flatMap((s) => s.players.map((p, i) => [p.id, s.deltas[i]!] as const)))
    .forEach(([id, delta]) => expected.set(id, (expected.get(id) ?? 0) + delta));
  assert.equal(expected.size, 3);
  const table = await json<StandingsDto>(call('/api/seasons/standings?format=singles'));
  table.rows.forEach((r) => assert.equal(r.todayDelta, expected.get(r.player.id) ?? null, r.player.shortName));

  await Promise.all(created.map(({ id }) => call(`/api/matches/${id}`, 0, { method: 'DELETE' })));
});

test('quien deja de jugar pierde elo por cada día con partidos seguido sin jugar tras los de gracia; el día en curso no cuenta', async () => {
  const { seasonReplay, invalidateRatings } = await import('./services/ratings.js');
  const { insertMatch } = await import('./queries/matches.js');
  // una temporada pasada con días fijos (la api ya no deja fecharlos: van por debajo): el 1 juegan 1–4; del 2 en
  // adelante, 1 y 2 contra 3 y 5, y 4 no vuelve
  const day = (n: number) => Date.UTC(2025, 6, n, 10);
  const lastDay = ABSENCE_GRACE_DAYS + 3;
  const created = Array.from({ length: lastDay }, (_, i) => i + 1).map((n) => ({
    id: insertMatch({ format: 'doubles', side1: [1, 2], side2: [3, n === 1 ? 4 : 5], score1: 7, score2: 5, playedAt: day(n) }, 1),
  }));
  invalidateRatings();
  const season = seasonOf(day(1));
  const absences = (now: number, id: number) => seasonReplay(season, 'doubles', now).series.get(id)!.filter((p) => p.absentAt !== undefined);
  // con el último día en curso, solo cuenta el primero tras la gracia; acabado, también él
  assert.equal(absences(day(lastDay), 4).length, 1);
  const series = seasonReplay(season, 'doubles', day(lastDay + 1)).series.get(4)!;
  assert.deepEqual(series.map((p) => p.rating - series[0]!.rating), [0, -ABSENCE_PENALTY, -2 * ABSENCE_PENALTY]);
  assert.deepEqual(series.slice(1).map((p) => p.absentAt), [day(lastDay - 1), day(lastDay)]);
  [1, 2, 3, 5].forEach((id) => assert.equal(absences(day(lastDay + 1), id).length, 0, `jugador ${id}`));
  // la clasificación de esa temporada ya lleva las dos ausencias
  const table = await json<StandingsDto>(call(`/api/seasons/standings?season=${season}&format=doubles`));
  assert.equal(table.rows.find((r) => r.player.id === 4)!.rating, series.at(-1)!.rating);
  await Promise.all(created.map(({ id }) => call(`/api/matches/${id}`, 0, { method: 'DELETE' })));
});

test('un partido nuevo solo puede ser de hoy o de ayer; uno antiguo se corrige sin cambiarle la fecha', async () => {
  const { insertMatch } = await import('./queries/matches.js');
  const { invalidateRatings } = await import('./services/ratings.js');
  const now = Date.now();
  const at = async (playedAt: number) => (await post('/api/matches', { ...DOUBLES, playedAt })).status;
  assert.equal(await at(now - 3 * DAY_MS), 400);
  assert.equal(await at(now + DAY_MS), 400);
  const rejected = await json<{ error: string }>(post('/api/matches', { ...DOUBLES, playedAt: now - 3 * DAY_MS }));
  assert.equal(rejected.error, 'played_at');
  const old = insertMatch({ ...DOUBLES, format: 'doubles', playedAt: now - 10 * DAY_MS }, 1);
  invalidateRatings();
  const edit = (playedAt: number) => call(`/api/matches/${old}`, 0, { method: 'PUT', body: JSON.stringify({ ...DOUBLES, score2: 3, playedAt }) });
  assert.equal((await edit(now - 10 * DAY_MS)).status, 200);
  assert.equal((await edit(now - 9 * DAY_MS)).status, 400);
  await call(`/api/matches/${old}`, 0, { method: 'DELETE' });
});

test('la lista para elegir dice los partidos de hoy de cada uno, de cualquier modalidad', async () => {
  const now = Date.now();
  const created = await Promise.all([
    post('/api/matches', { format: 'singles', side1: [1], side2: [2], score1: 7, score2: 4, playedAt: now - DAY_MS }),
    post('/api/matches', { format: 'singles', side1: [1], side2: [3], score1: 7, score2: 1, playedAt: now - 2 }),
    post('/api/matches', { ...DOUBLES, playedAt: now - 1 }),
  ].map((r) => json<{ id: number }>(r)));
  const doubles = [...DOUBLES.side1, ...DOUBLES.side2];
  const expected = (id: number) => Number(id === 1 || id === 3) + Number(doubles.includes(id));
  const roster = await json<RosterPlayerDto[]>(call('/api/players'));
  roster.forEach((p) => assert.equal(p.playedToday, expected(p.id), p.shortName));
  await Promise.all(created.map(({ id }) => call(`/api/matches/${id}`, 0, { method: 'DELETE' })));
});

test('récords: lo mejor y lo peor de cada uno, y en la liga quien llegó antes o todos los del mismo partido', async () => {
  const now = Date.now();
  const singles = (side1: number, side2: number, score1: number, score2: number, ago: number) =>
    json<{ id: number }>(post('/api/matches', { format: 'singles', side1: [side1], side2: [side2], score1, score2, playedAt: now - ago }));
  const created = [await singles(4, 5, 7, 0, 3), await singles(4, 5, 7, 5, 2), await singles(5, 4, 7, 3, 1)];
  const profile = await json<ProfileDto>(call('/api/players/4/profile?format=singles'));
  const mine = new Map(profile.records.season.map((r) => [r.kind, r]));
  assert.deepEqual([mine.get('winStreak')?.value, mine.get('winStreak')?.matchId], [2, created[1]!.id]);
  assert.deepEqual([mine.get('lossStreak')?.value, mine.get('lossStreak')?.matchId], [1, created[2]!.id]);
  assert.deepEqual([mine.get('bigWin')?.value, mine.get('bigWin')?.score], [7, [7, 0]]);
  assert.deepEqual([mine.get('bigLoss')?.value, mine.get('bigLoss')?.score], [4, [3, 7]]);
  assert.deepEqual([mine.get('upsetWin')?.value, mine.get('upsetWin')?.matchId], [0.5, created[0]!.id]);
  assert.deepEqual([mine.get('busiestDay')?.value, mine.get('busiestSeason')?.value], [3, 3]);
  assert.ok(mine.get('bestMatch')!.value > 0 && mine.get('worstMatch')!.value < 0);
  assert.deepEqual(profile.records.all, profile.records.season);

  const { records } = await json<RecordsDto>(call('/api/seasons/records?format=singles'));
  const held = new Map(records.season.map((r) => [r.kind, [r.value, r.players.map((p) => p.shortName)]]));
  assert.deepEqual(held.get('winStreak'), [2, ['Marta G.']]);
  assert.deepEqual(held.get('lossStreak'), [2, ['Pablo S.']]);
  assert.deepEqual(held.get('busiestDay'), [3, ['Marta G.', 'Pablo S.']]);
  await Promise.all(created.map(({ id }) => call(`/api/matches/${id}`, 0, { method: 'DELETE' })));
});

test('alta de un compañero que aún no ha entrado, solo de okticket.es', async () => {
  assert.equal((await post('/api/players', { name: 'Elena Vidal', email: 'elena@gmail.com' })).status, 400);
  assert.equal((await post('/api/players', { name: 'Elena Vidal', email: 'Elena@okticket.es' })).status, 201);
  assert.equal((await post('/api/players', { name: 'Elena V', email: 'elena@okticket.es' })).status, 409);
});

test('quien se dio de alta a mano se funde con su cuenta de google al entrar', async () => {
  const { playerForGoogle } = await import('./services/auth.js');
  const added = await json<{ id: number }>(post('/api/players', { name: 'Diego F', email: 'diego@okticket.es' }));
  await post('/api/matches', { ...DOUBLES, side2: [3, added.id] });
  const google = { sub: 'google-diego', email: 'Diego@okticket.es', name: 'Diego Fernández', picture: 'https://foto' };
  const linked = playerForGoogle(google);
  assert.equal(linked.id, added.id);
  assert.equal(playerForGoogle(google).id, added.id);
  const profile = await json<ProfileDto>(call(`/api/players/${added.id}/profile`));
  assert.deepEqual([profile.player.name, profile.player.picture, profile.losses], ['Diego Fernández', 'https://foto', 1]);
  // con otro email no hay forma de saber que es la misma persona: sale un jugador nuevo
  assert.notEqual(playerForGoogle({ ...google, sub: 'google-otro', email: 'dfernandez@okticket.es' }).id, added.id);
});

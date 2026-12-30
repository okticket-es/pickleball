// lo que sale de repetir una temporada: clasificación y su evolución, temporadas con su podio, la lista de partidos
// (con el puesto de cada jugador antes y después) y el perfil de un jugador (racha, curva de elo, cara a cara, compañeros
// y récords)
import {
  ELO_BASE,
  FORMAT,
  FORMATS,
  dayOf,
  seasonOf,
  type Format,
  type MatchDto,
  type OpponentStat,
  type PartnerStat,
  type PlayerDto,
  type ProfileDto,
  type RankStep,
  type RankTimelineDto,
  type SeasonDto,
  type StandingRow,
  type StandingsDto,
} from '@pickleball/contracts';
import { listPlayers, toPlayerDto } from '../queries/players.js';
import { seasonCounts, seasonMatches, type MatchRow } from '../queries/matches.js';
import { playerDelta, seasonReplay, type MatchOutcome, type SeasonReplay, type TableEntry } from './ratings.js';
import { playerRecords } from './records.js';
import { PODIUM_SIZE } from '../constants.js';

const playerIndex = (): Map<number, PlayerDto> => new Map(listPlayers().map((p) => [p.id, toPlayerDto(p)]));

const sidesOf = (m: MatchRow, playerId: number) =>
  m.side1.includes(playerId)
    ? { own: m.side1, rivals: m.side2, ownScore: m.score1, rivalScore: m.score2 }
    : { own: m.side2, rivals: m.side1, ownScore: m.score2, rivalScore: m.score1 };

const plays = (m: MatchRow, playerId: number): boolean => m.side1.includes(playerId) || m.side2.includes(playerId);

/** una tabla en el orden de la clasificación: elo, luego victorias, luego nombre. */
const ranked = (table: TableEntry[], players: Map<number, PlayerDto>): TableEntry[] =>
  table
    .filter((e) => players.has(e.id))
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || players.get(a.id)!.name.localeCompare(players.get(b.id)!.name));

type Ranks = Map<number, number>;

const ranksOf = (table: TableEntry[], players: Map<number, PlayerDto>): Ranks =>
  new Map(ranked(table, players).map((e, i) => [e.id, i + 1]));

/** puesto de cada jugador justo antes y justo después de cada partido, por id de partido (las ausencias van antes). */
function rankHistory({ matches, openings, tables }: SeasonReplay, players: Map<number, PlayerDto>): Map<number, { before: Ranks; after: Ranks }> {
  return new Map(matches.map((m) => [m.id, { before: ranksOf(openings.get(m.id)!, players), after: ranksOf(tables.get(m.id)!, players) }]));
}

/** clasificación de una temporada y modalidad: quien ha jugado, por elo, con lo que ha ganado o perdido hoy. */
export function standings(season: string, format: Format, now = Date.now()): StandingsDto {
  const { matches, outcomes, final } = seasonReplay(season, format, now);
  const players = playerIndex();
  // el cambio de cada fila es el de hoy en hora de madrid (juan, 17/12), como los días de la evolución. las ausencias
  // cuentan al acabar su día, así que nunca caen en el de hoy
  const today = dayOf(now);
  const todays = matches.filter((m) => dayOf(m.playedAt) === today);
  const rows = ranked(final, players).map((e, i): StandingRow => {
    const own = matches.filter((m) => plays(m, e.id));
    const played = todays.filter((m) => plays(m, e.id));
    const todayDelta = played.length ? played.reduce((sum, m) => sum + playerDelta(m, outcomes.get(m.id), e.id), 0) : null;
    return { player: players.get(e.id)!, rating: e.rating, wins: e.wins, losses: own.length - e.wins, todayDelta, rank: i + 1 };
  });
  return { season, format, matchCount: matches.length, rows };
}

/** cuánto elo movió un partido entre todos: ganancias y pérdidas suman, no se compensan. */
const eloMoved = (outcome: MatchOutcome): number =>
  outcome.sides.flatMap((s) => s.deltas).reduce((sum, delta) => sum + Math.abs(delta), 0);

/** la clasificación al acabar cada día con partidos de la temporada (hora de madrid): lo que pinta su evolución. */
export function rankTimeline(season: string, format: Format): RankTimelineDto {
  const replay = seasonReplay(season, format);
  const players = playerIndex();
  // la tabla de cada día es la de cuando acabó, ausencias incluidas
  const steps = [...replay.days].map(([day, played]): RankStep => ({
    day,
    playedAt: played.at(-1)!.playedAt,
    matches: played.length,
    eloMoved: played.reduce((sum, m) => sum + eloMoved(replay.outcomes.get(m.id)!), 0),
    ranks: Object.fromEntries(ranksOf(replay.closings.get(day)!, players)),
  }));
  const ids = new Set(replay.matches.flatMap((m) => [...m.side1, ...m.side2]));
  return { season, format, players: [...ids].flatMap((id) => players.get(id) ?? []), steps };
}

/** temporadas con partidos más la actual, la más reciente primero, con su podio por modalidad. */
export function seasonsOverview(now = Date.now()): SeasonDto[] {
  const current = seasonOf(now);
  const counts = seasonCounts();
  const keys = [...new Set([current, ...counts.map((c) => c.season)])].sort().reverse();
  return keys.map((key) => ({
    key,
    current: key === current,
    matchCount: counts.find((c) => c.season === key)?.count ?? 0,
    podium: Object.fromEntries(FORMATS.map((f) => [f, standings(key, f, now).rows.slice(0, PODIUM_SIZE)])) as SeasonDto['podium'],
  }));
}

/** los partidos de una temporada, el último primero, con lo que movió cada uno el elo; por modalidad o jugador si se pide. */
export function seasonMatchList(
  season: string,
  viewerId: number,
  filter: { format?: Format; playerId?: number } = {},
): MatchDto[] {
  const players = playerIndex();
  const replays = FORMATS.map((f) => seasonReplay(season, f));
  const outcomes = new Map(replays.flatMap((r) => [...r.outcomes]));
  const ranks = new Map(replays.flatMap((r) => [...rankHistory(r, players)]));
  const dto = (ids: number[]) => ids.map((id) => players.get(id)!).filter(Boolean);
  const empty = (ids: number[]) => ({ before: ids.map(() => 0), expected: ids.map(() => 0), deltas: ids.map(() => 0) });
  const rankOf = (matchId: number, ids: number[]) => {
    const moved = ranks.get(matchId);
    return { rankBefore: ids.map((id) => moved?.before.get(id) ?? null), rankAfter: ids.map((id) => moved?.after.get(id) ?? 0) };
  };
  return seasonMatches(season, filter.format)
    .filter((m) => filter.playerId === undefined || plays(m, filter.playerId))
    .reverse()
    .map((m): MatchDto => {
      const outcome = outcomes.get(m.id);
      const [one, two] = outcome?.sides ?? [empty(m.side1), empty(m.side2)];
      return {
        id: m.id,
        format: m.format,
        season: m.season,
        playedAt: m.playedAt,
        sides: [
          { players: dto(m.side1), score: m.score1, ...one, ...rankOf(m.id, m.side1) },
          { players: dto(m.side2), score: m.score2, ...two, ...rankOf(m.id, m.side2) },
        ],
        multiplier: outcome?.multiplier ?? 1,
        recordedBy: players.get(m.recordedBy)!,
        canEdit: m.recordedBy === viewerId || plays(m, viewerId),
      };
    });
}

function streaks(results: boolean[]): { streak: number; bestWinStreak: number } {
  return results.reduce(
    (acc, won) => {
      const streak = won ? Math.max(acc.streak, 0) + 1 : Math.min(acc.streak, 0) - 1;
      return { streak, bestWinStreak: Math.max(acc.bestWinStreak, streak) };
    },
    { streak: 0, bestWinStreak: 0 },
  );
}

/** el perfil de un jugador en una temporada y modalidad; null si el jugador no existe. */
export function profile(playerId: number, season: string, format: Format): ProfileDto | null {
  const players = playerIndex();
  const player = players.get(playerId);
  if (!player) return null;
  const { matches, outcomes, series } = seasonReplay(season, format);
  const table = standings(season, format);
  const own = matches.filter((m) => plays(m, playerId));
  const results = own.map((m) => sidesOf(m, playerId)).map((s) => ({ ...s, won: s.ownScore > s.rivalScore }));

  const headToHead = new Map<number, OpponentStat>();
  const partners = new Map<number, PartnerStat>();
  own.forEach((m, i) => {
    const r = results[i]!;
    const delta = playerDelta(m, outcomes.get(m.id), playerId);
    r.rivals.forEach((id) => {
      const prev = headToHead.get(id);
      headToHead.set(id, {
        player: players.get(id)!,
        wins: (prev?.wins ?? 0) + Number(r.won),
        losses: (prev?.losses ?? 0) + Number(!r.won),
        last: { won: r.won, own: r.ownScore, opponent: r.rivalScore, playedAt: m.playedAt },
      });
    });
    r.own.filter((id) => id !== playerId).forEach((id) => {
      const prev = partners.get(id);
      partners.set(id, {
        player: players.get(id)!,
        wins: (prev?.wins ?? 0) + Number(r.won),
        losses: (prev?.losses ?? 0) + Number(!r.won),
        delta: (prev?.delta ?? 0) + delta,
      });
    });
  });
  const byGames = <T extends { wins: number; losses: number }>(a: T, b: T) => b.wins + b.losses - (a.wins + a.losses);
  const row = table.rows.find((r) => r.player.id === playerId);
  return {
    player,
    season,
    format,
    rating: row?.rating ?? ELO_BASE,
    rank: row?.rank ?? null,
    playerCount: table.rows.length,
    wins: results.filter((r) => r.won).length,
    losses: results.filter((r) => !r.won).length,
    ...streaks(results.map((r) => r.won)),
    series: [{ rating: ELO_BASE, matchId: null }, ...(series.get(playerId) ?? [])],
    headToHead: [...headToHead.values()].filter((s) => s.player).sort(byGames),
    partners: format === FORMAT.doubles ? [...partners.values()].filter((s) => s.player).sort(byGames) : [],
    records: playerRecords(playerId, season, format),
  };
}

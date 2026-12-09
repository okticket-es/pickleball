// lo que sale de repetir una temporada: clasificación, temporadas con su podio, la lista de partidos y el perfil de
// un jugador (racha, curva de elo, cara a cara y compañeros)
import {
  ELO_BASE,
  FORMAT,
  FORMATS,
  seasonOf,
  type Format,
  type MatchDto,
  type OpponentStat,
  type PartnerStat,
  type PlayerDto,
  type ProfileDto,
  type SeasonDto,
  type StandingRow,
  type StandingsDto,
} from '@pickleball/contracts';
import { listPlayers, toPlayerDto } from '../queries/players.js';
import { seasonCounts, seasonMatches, type MatchRow } from '../queries/matches.js';
import { playerDelta, seasonReplay } from './ratings.js';
import { DAY_MS, PODIUM_SIZE, RECENT_DAYS } from '../constants.js';

const playerIndex = (): Map<number, PlayerDto> => new Map(listPlayers().map((p) => [p.id, toPlayerDto(p)]));

const sidesOf = (m: MatchRow, playerId: number) =>
  m.side1.includes(playerId)
    ? { own: m.side1, rivals: m.side2, ownScore: m.score1, rivalScore: m.score2 }
    : { own: m.side2, rivals: m.side1, ownScore: m.score2, rivalScore: m.score1 };

const plays = (m: MatchRow, playerId: number): boolean => m.side1.includes(playerId) || m.side2.includes(playerId);

/** clasificación de una temporada y modalidad: quien ha jugado, por elo. */
export function standings(season: string, format: Format, now = Date.now()): StandingsDto {
  const { matches, ratings, outcomes } = seasonReplay(season, format);
  const players = playerIndex();
  const since = now - RECENT_DAYS * DAY_MS;
  const rows = [...ratings.entries()]
    .map(([id, rating]) => {
      const own = matches.filter((m) => plays(m, id));
      const won = own.filter((m) => sidesOf(m, id).ownScore > sidesOf(m, id).rivalScore).length;
      const recentDelta = own
        .filter((m) => m.playedAt >= since)
        .reduce((sum, m) => sum + playerDelta(m, outcomes.get(m.id), id), 0);
      return { player: players.get(id)!, rating, wins: won, losses: own.length - won, recentDelta };
    })
    .filter((r) => r.player)
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.player.name.localeCompare(b.player.name))
    .map((r, i): StandingRow => ({ ...r, rank: i + 1 }));
  return { season, format, matchCount: matches.length, rows };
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
  const outcomes = new Map(FORMATS.flatMap((f) => [...seasonReplay(season, f).outcomes]));
  const dto = (ids: number[]) => ids.map((id) => players.get(id)!).filter(Boolean);
  const empty = (ids: number[]) => ({ before: ids.map(() => 0), expected: ids.map(() => 0), deltas: ids.map(() => 0) });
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
          { players: dto(m.side1), score: m.score1, before: one.before, expected: one.expected, deltas: one.deltas },
          { players: dto(m.side2), score: m.score2, before: two.before, expected: two.expected, deltas: two.deltas },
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
  };
}

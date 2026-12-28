// récords (juan, 28/12): lo mejor y lo peor de cada jugador, de una temporada o de todas, y quién tiene cada uno en la
// liga. salen de repetir las temporadas en orden (ratings.ts); las rachas siguen de una temporada a la siguiente. a
// igualdad lo conserva quien llegó antes, como en el deporte, y quienes llegaron en el mismo partido lo comparten. lo
// bueno solo cuenta si es bueno (un día que sumó, un partido ganado) y lo malo si es malo
import {
  RECORD,
  RECORD_KINDS,
  beatsRecord,
  type Format,
  type LeagueRecordDto,
  type PlayerDto,
  type RecordDto,
  type RecordKind,
  type RecordScope,
  type RecordsDto,
} from '@pickleball/contracts';
import { listPlayers, toPlayerDto } from '../queries/players.js';
import { seasonCounts, type MatchRow } from '../queries/matches.js';
import { seasonReplay, type SeasonReplay } from './ratings.js';

type Mark = Omit<RecordDto, 'kind' | 'value'>;
type Board = Map<RecordKind, RecordDto>;

const markOf = (m: MatchRow, score: [number, number] | null = null, matchId: number | null = null): Mark => ({
  playedAt: m.playedAt,
  season: m.season,
  matchId,
  score,
});

/** los récords de cada jugador sobre esas temporadas, ya en orden. */
function boards(replays: SeasonReplay[]): Map<number, Board> {
  const result = new Map<number, Board>();
  const offer = (id: number, kind: RecordKind, value: number, mark: Mark) => {
    const board = result.get(id) ?? new Map<RecordKind, RecordDto>();
    if (beatsRecord(kind, value, board.get(kind)?.value)) board.set(kind, { kind, value, ...mark });
    result.set(id, board);
  };
  // victorias (>0) o derrotas (<0) seguidas de cada uno
  const streaks = new Map<number, number>();
  replays.forEach(({ matches, outcomes, series, days }) => {
    const seasonPlayed = new Map<number, number>();
    matches.forEach((m) => {
      const outcome = outcomes.get(m.id)!;
      [m.side1, m.side2].forEach((ids, s) =>
        ids.forEach((id, i) => {
          const score: [number, number] = s === 0 ? [m.score1, m.score2] : [m.score2, m.score1];
          const won = score[0] > score[1];
          const delta = outcome.sides[s]!.deltas[i]!;
          const mark = markOf(m, score, m.id);
          const held = streaks.get(id) ?? 0;
          const streak = won ? Math.max(held, 0) + 1 : Math.min(held, 0) - 1;
          streaks.set(id, streak);
          seasonPlayed.set(id, (seasonPlayed.get(id) ?? 0) + 1);
          offer(id, won ? RECORD.winStreak : RECORD.lossStreak, Math.abs(streak), mark);
          if (delta) offer(id, delta > 0 ? RECORD.bestMatch : RECORD.worstMatch, delta, mark);
          offer(id, won ? RECORD.upsetWin : RECORD.upsetLoss, outcome.sides[s]!.expected[i]!, mark);
          offer(id, won ? RECORD.bigWin : RECORD.bigLoss, Math.abs(score[0] - score[1]), mark);
          offer(id, RECORD.busiestSeason, seasonPlayed.get(id)!, markOf(m));
        }),
      );
    });
    days.forEach((played) => {
      const day = new Map<number, { count: number; delta: number; last: MatchRow }>();
      played.forEach((m) => {
        const outcome = outcomes.get(m.id)!;
        [m.side1, m.side2].forEach((ids, s) =>
          ids.forEach((id, i) => {
            const prev = day.get(id);
            const count = (prev?.count ?? 0) + 1;
            day.set(id, { count, delta: (prev?.delta ?? 0) + outcome.sides[s]!.deltas[i]!, last: m });
            offer(id, RECORD.busiestDay, count, markOf(m));
          }),
        );
      });
      day.forEach(({ delta, last }, id) => {
        if (delta) offer(id, delta > 0 ? RECORD.bestDay : RECORD.worstDay, delta, markOf(last));
      });
    });
    const byId = new Map(matches.map((m) => [m.id, m]));
    series.forEach((points, id) =>
      points.forEach((point) => {
        const m = point.matchId === null ? null : byId.get(point.matchId)!;
        const mark: Mark = m
          ? markOf(m, m.side1.includes(id) ? [m.score1, m.score2] : [m.score2, m.score1], m.id)
          : { playedAt: point.absentAt!, season: matches[0]!.season, matchId: null, score: null };
        offer(id, RECORD.peakElo, point.rating, mark);
        offer(id, RECORD.lowElo, point.rating, mark);
      }),
    );
  });
  return result;
}

/** `fill` sobre la temporada elegida y sobre todas, de la más antigua a la última. */
const byScope = <T>(fill: (replays: SeasonReplay[]) => T, season: string, format: Format): Record<RecordScope, T> => ({
  season: fill([seasonReplay(season, format)]),
  all: fill(
    seasonCounts()
      .map((c) => c.season)
      .sort()
      .map((key) => seasonReplay(key, format)),
  ),
});

const ordered = (board: Board | undefined): RecordDto[] => RECORD_KINDS.flatMap((kind) => board?.get(kind) ?? []);

/** los récords de un jugador, de la temporada y de siempre. */
export function playerRecords(playerId: number, season: string, format: Format): Record<RecordScope, RecordDto[]> {
  return byScope((replays) => ordered(boards(replays).get(playerId)), season, format);
}

/** quién tiene cada récord de la liga: el mejor valor y, a igualdad, quien llegó antes (o todos los de ese partido). */
function league(replays: SeasonReplay[], players: Map<number, PlayerDto>): LeagueRecordDto[] {
  const held = [...boards(replays)].filter(([id]) => players.has(id));
  return RECORD_KINDS.flatMap((kind) => {
    const entries = held.flatMap(([id, board]) => {
      const record = board.get(kind);
      return record ? [{ id, record }] : [];
    });
    const best = entries.reduce<RecordDto | undefined>(
      (top, { record }) =>
        !top || beatsRecord(kind, record.value, top.value) || (record.value === top.value && record.playedAt < top.playedAt)
          ? record
          : top,
      undefined,
    );
    if (!best) return [];
    const holders = entries.filter(({ record }) => record.value === best.value && record.playedAt === best.playedAt);
    return [{ ...best, players: holders.map(({ id }) => players.get(id)!) }];
  });
}

/** los récords de la liga en una temporada y modalidad, y los de siempre en esa modalidad. */
export function leagueRecords(season: string, format: Format): RecordsDto {
  const players = new Map(listPlayers().map((p) => [p.id, toPlayerDto(p)]));
  return { season, format, records: byScope((replays) => league(replays, players), season, format) };
}

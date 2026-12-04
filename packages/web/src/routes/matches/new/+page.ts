// formulario de partido: nuevo, corrección (?edit=12&season=2026-Q4) o lo que manda el marcador al terminar
// (?from=scorer&format=doubles&scoring=sideout&side1=1,2&side2=3,4&score=7-4)
import { FORMAT, FORMATS, SCORING, SCORINGS, type Format, type MatchDto, type Scoring } from '@pickleball/contracts';
import { api } from '$lib/api';
import { EMPTY_SLOTS, slotsOf, type Slots } from '$lib/slots';
import type { PageLoad } from './$types';

export interface MatchForm {
  format: Format;
  scoring: Scoring;
  slots: Slots;
  score1: number | null;
  score2: number | null;
  playedAt: number;
}

const SCORE_PARAM = /^(\d+)-(\d+)$/;
const ids = (v: string | null): number[] => (v ?? '').split(',').map(Number).filter((n) => n > 0);
const oneOf = <T extends string>(values: readonly T[], v: string | null, fallback: T): T =>
  values.find((x) => x === v) ?? fallback;

function fromMatch(match: MatchDto): MatchForm {
  const [one, two] = match.sides;
  return {
    format: match.format,
    scoring: match.scoring,
    slots: slotsOf(one.players.map((p) => p.id), two.players.map((p) => p.id)),
    score1: one.score,
    score2: two.score,
    playedAt: match.playedAt,
  };
}

function fromUrl(url: URL, meId: number): MatchForm {
  const score = SCORE_PARAM.exec(url.searchParams.get('score') ?? '');
  const prefilled = url.searchParams.has('side1');
  return {
    format: oneOf(FORMATS, url.searchParams.get('format'), FORMAT.doubles),
    scoring: oneOf(SCORINGS, url.searchParams.get('scoring'), SCORING.sideout),
    slots: prefilled ? slotsOf(ids(url.searchParams.get('side1')), ids(url.searchParams.get('side2'))) : [meId, ...EMPTY_SLOTS.slice(1)],
    score1: score ? Number(score[1]) : null,
    score2: score ? Number(score[2]) : null,
    playedAt: Date.now(),
  };
}

export const load: PageLoad = async ({ fetch, url, parent }) => {
  const { me } = await parent();
  const editId = Number(url.searchParams.get('edit')) || null;
  const season = url.searchParams.get('season') ?? undefined;
  const [players, doubles, singles, matches] = await Promise.all([
    api.players(fetch),
    api.standings(fetch, undefined, FORMAT.doubles),
    api.standings(fetch, undefined, FORMAT.singles),
    editId ? api.matches(fetch, season) : Promise.resolve([]),
  ]);
  const editing = matches.find((m) => m.id === editId) ?? null;
  const ratings = (rows: typeof doubles.rows) => Object.fromEntries(rows.map((r) => [r.player.id, r.rating]));
  return {
    players,
    ratings: { doubles: ratings(doubles.rows), singles: ratings(singles.rows) } as Record<Format, Record<number, number>>,
    editing,
    form: editing ? fromMatch(editing) : fromUrl(url, me!.id),
    fromScorer: url.searchParams.get('from') === 'scorer',
  };
};

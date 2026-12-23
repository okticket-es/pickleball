// alta, corrección y borrado de partidos: las reglas compartidas (matchError, playedAtError), que los jugadores existan
// y quién puede tocarlo (quien lo registró o cualquiera de los que jugaron). toda escritura rehace el elo
import { matchError, playedAtError, type MatchBody, type MatchError } from '@pickleball/contracts';
import { countPlayers } from '../queries/players.js';
import { deleteMatch, insertMatch, matchById, updateMatch, type MatchWrite } from '../queries/matches.js';
import { invalidateRatings } from './ratings.js';

export const WRITE_ERROR = { unknownPlayer: 'unknown_player', forbidden: 'forbidden', notFound: 'not_found' } as const;
export type WriteErrorCode = MatchError | (typeof WRITE_ERROR)[keyof typeof WRITE_ERROR];

/** por qué no se pudo escribir un partido; el borde http lo traduce a su código. */
export class MatchWriteError extends Error {
  constructor(readonly code: WriteErrorCode) {
    super(`partido no válido: ${code}`);
  }
}

function validated(body: MatchBody, fallback: number, now = Date.now()): MatchWrite {
  const rule = matchError(body);
  if (rule) throw new MatchWriteError(rule);
  const ids = [...body.side1, ...body.side2];
  if (countPlayers(ids) !== ids.length) throw new MatchWriteError(WRITE_ERROR.unknownPlayer);
  // una fecha nueva solo puede ser de hoy o de ayer; un partido que se corrige puede quedarse en la suya
  const playedAt = body.playedAt ?? fallback;
  const late = playedAt === fallback ? null : playedAtError(playedAt, now);
  if (late) throw new MatchWriteError(late);
  return { ...body, playedAt };
}

function editable(id: number, editorId: number) {
  const match = matchById(id);
  if (!match) throw new MatchWriteError(WRITE_ERROR.notFound);
  const involved = match.recordedBy === editorId || [...match.side1, ...match.side2].includes(editorId);
  if (!involved) throw new MatchWriteError(WRITE_ERROR.forbidden);
  return match;
}

export function createMatch(body: MatchBody, recordedBy: number): number {
  const id = insertMatch(validated(body, Date.now()), recordedBy);
  invalidateRatings();
  return id;
}

export function editMatch(id: number, body: MatchBody, editorId: number): void {
  const current = editable(id, editorId);
  updateMatch(id, validated(body, current.playedAt));
  invalidateRatings();
}

export function removeMatch(id: number, editorId: number): void {
  editable(id, editorId);
  deleteMatch(id);
  invalidateRatings();
}

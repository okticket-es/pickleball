// reglas de un partido de pickleball de okticket (t#803): modalidades, puntuación, cuándo un resultado es final y qué
// fecha puede llevar. un partido es un solo juego a 7; desde el 6–6 se sigue hasta sacar 2 de ventaja. web y api
// aplican estas mismas reglas
import { DAY_MS, dayOf } from './season.js';
export const FORMAT = { singles: 'singles', doubles: 'doubles' } as const;
export type Format = (typeof FORMAT)[keyof typeof FORMAT];
export const FORMATS = Object.values(FORMAT) as [Format, ...Format[]];

/** cada lado de un partido: 0 es el equipo 1 y 1 el equipo 2. */
export type Side = 0 | 1;
/** puntos de cada lado, en el orden de `Side`. */
export type Score = [number, number];

/** jugadores por lado en cada modalidad. */
export const PLAYERS_PER_SIDE: Record<Format, number> = { singles: 1, doubles: 2 };

/** puntos para ganar; desde el empate a TARGET_POINTS - 1 se sigue hasta sacar WIN_BY de ventaja. */
export const TARGET_POINTS = 7;
export const WIN_BY = 2;

export const MATCH_ERROR = {
  sideSize: 'side_size',
  repeatedPlayer: 'repeated_player',
  tie: 'tie',
  score: 'score',
  playedAt: 'played_at',
} as const;
export type MatchError = (typeof MATCH_ERROR)[keyof typeof MATCH_ERROR];

export interface MatchRules {
  format: Format;
  side1: readonly number[];
  side2: readonly number[];
  score1: number;
  score2: number;
}

/** true si el marcador cierra un partido: 7 con el rival en 5 o menos, o más de 7 con 2 de ventaja. */
export function isFinalScore(a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b) || Math.min(a, b) < 0) return false;
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi === TARGET_POINTS && lo <= TARGET_POINTS - WIN_BY) || (hi > TARGET_POINTS && hi - lo === WIN_BY);
}

/** días antes de hoy (hora de madrid) a los que aún se puede fechar un partido (juan, 23/12: no más allá de ayer). */
export const BACKDATE_DAYS = 1;
// el reloj de un móvil puede ir algo adelantado
const CLOCK_SKEW_MS = 5 * 60_000;
// el mediodía utc cae en el mismo día en madrid (utc+1 o +2): restar días desde ahí no lo mueve el cambio de hora
const NOON_UTC = 'T12:00:00Z';

/**
 * MATCH_ERROR.playedAt si un partido con fecha nueva no es de entre el principio de ayer y ahora: fechado en otro día
 * sin partidos, lo convertiría en un día de ausencias para todos los demás.
 */
export function playedAtError(playedAt: number, now: number): MatchError | null {
  const earliest = dayOf(Date.parse(`${dayOf(now)}${NOON_UTC}`) - BACKDATE_DAYS * DAY_MS);
  return playedAt > now + CLOCK_SKEW_MS || dayOf(playedAt) < earliest ? MATCH_ERROR.playedAt : null;
}

/** lado que gana con ese marcador, o null si el partido sigue. */
export const winnerOf = ([a, b]: Readonly<Score>): Side | null => (isFinalScore(a, b) ? (a > b ? 0 : 1) : null);

/** el primer incumplimiento de las reglas de un partido, o null si se puede guardar. */
export function matchError(m: MatchRules): MatchError | null {
  const size = PLAYERS_PER_SIDE[m.format];
  if (m.side1.length !== size || m.side2.length !== size) return MATCH_ERROR.sideSize;
  if (new Set([...m.side1, ...m.side2]).size !== size * 2) return MATCH_ERROR.repeatedPlayer;
  if (m.score1 === m.score2) return MATCH_ERROR.tie;
  return isFinalScore(m.score1, m.score2) ? null : MATCH_ERROR.score;
}

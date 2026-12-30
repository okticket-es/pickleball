// las formas que viajan entre la api y la web: respuestas y cuerpos de petición
import type { Format } from './match.js';
import type { RecordKind, RecordScope } from './records.js';

export interface PlayerDto {
  id: number;
  name: string;
  shortName: string;
  initials: string;
  picture: string | null;
}

/** un jugador para elegir en un partido, con cuántos ha jugado con quien pregunta (de compañero o de rival). */
export interface RosterPlayerDto extends PlayerDto {
  together: number;
  /** partidos de hoy (día de madrid, cualquier modalidad): el sorteo hace jugar antes a quien menos lleva. */
  playedToday: number;
}

export interface MeDto extends PlayerDto {
  email: string;
}

export interface StandingRow {
  player: PlayerDto;
  rating: number;
  rank: number;
  wins: number;
  losses: number;
  /** suma de sus cambios de elo de hoy (día de madrid); null si hoy no ha jugado. */
  todayDelta: number | null;
}

export interface StandingsDto {
  season: string;
  format: Format;
  matchCount: number;
  rows: StandingRow[];
}

export interface MatchSideDto {
  players: PlayerDto[];
  score: number;
  /** elo de cada jugador antes del partido, en el orden de `players`. */
  before: number[];
  /** probabilidad de ganar de cada jugador (su elo frente a la media de los rivales). */
  expected: number[];
  /** cambio de elo de cada jugador por este partido. */
  deltas: number[];
  /** puesto de cada jugador en la clasificación justo antes del partido (null si aún no había jugado). */
  rankBefore: (number | null)[];
  /** puesto de cada jugador justo después. */
  rankAfter: number[];
}

export interface MatchDto {
  id: number;
  format: Format;
  season: string;
  playedAt: number;
  sides: [MatchSideDto, MatchSideDto];
  /** factor del margen (×1 si se gana por 2), ya corregido por la ventaja de elo del ganador. */
  multiplier: number;
  recordedBy: PlayerDto;
  canEdit: boolean;
}

/** un día de la evolución de la clasificación: cuántos partidos se jugaron, el elo que movieron y el puesto de cada jugador al acabar. */
export interface RankStep {
  /** el día en hora de madrid, «2026-12-10». */
  day: string;
  /** hora del último partido del día. */
  playedAt: number;
  matches: number;
  /** elo movido en sus partidos: lo que ganó o perdió cada jugador, sin signo (las ausencias no se juegan). */
  eloMoved: number;
  /** puesto de cada jugador que ya ha jugado, por id, tras el último partido del día. */
  ranks: Record<number, number>;
}

export interface RankTimelineDto {
  season: string;
  format: Format;
  /** quienes han jugado en la temporada y modalidad. */
  players: PlayerDto[];
  /** un paso por día con partidos, en orden. */
  steps: RankStep[];
}

export interface SeasonDto {
  key: string;
  current: boolean;
  matchCount: number;
  /** los tres primeros de cada modalidad (vacío si no se jugó). */
  podium: Record<Format, StandingRow[]>;
}

export interface OpponentStat {
  player: PlayerDto;
  wins: number;
  losses: number;
  last: { won: boolean; own: number; opponent: number; playedAt: number };
}

export interface PartnerStat {
  player: PlayerDto;
  wins: number;
  losses: number;
  /** elo ganado o perdido jugando juntos. */
  delta: number;
}

/** un punto de la curva de elo: el rating tras un partido, tras un día sin jugar que costó elo o al inicio de la temporada. */
export interface EloPoint {
  rating: number;
  /** el partido que lo movió; null al inicio o en un día sin jugar. */
  matchId: number | null;
  /** en un día sin jugar: la hora del último partido de ese día. */
  absentAt?: number;
}

export interface ProfileDto {
  player: PlayerDto;
  season: string;
  format: Format;
  rating: number;
  rank: number | null;
  playerCount: number;
  wins: number;
  losses: number;
  /** racha en curso: victorias (>0) o derrotas (<0) seguidas. */
  streak: number;
  bestWinStreak: number;
  /** elo tras cada partido de la temporada, empezando por la base. */
  series: EloPoint[];
  headToHead: OpponentStat[];
  partners: PartnerStat[];
  /** sus récords de la temporada y de siempre, en el orden de RECORD. */
  records: Record<RecordScope, RecordDto[]>;
}

/** un récord de un jugador: su valor y cuándo lo alcanzó. */
export interface RecordDto {
  kind: RecordKind;
  /** partidos seguidos, elo, cambio de elo, probabilidad de ganar (0–1), margen o partidos, según el récord. */
  value: number;
  /** cuándo llegó a él: el partido que lo marcó o, en un día, el último que jugó ese día. */
  playedAt: number;
  season: string;
  /** el partido que lo marcó; null en los de un día, en los de la temporada y en un elo que bajó por no jugar. */
  matchId: number | null;
  /** el resultado de ese partido, el suyo primero. */
  score: [number, number] | null;
}

/** un récord de la liga: quien llegó antes y, si llegaron en el mismo partido, todos ellos. */
export interface LeagueRecordDto extends RecordDto {
  players: PlayerDto[];
}

export interface RecordsDto {
  season: string;
  format: Format;
  records: Record<RecordScope, LeagueRecordDto[]>;
}

export interface MatchBody {
  format: Format;
  playedAt?: number;
  side1: number[];
  side2: number[];
  score1: number;
  score2: number;
}

export interface NewPlayerBody {
  name: string;
  email: string;
}

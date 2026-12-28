// récords (juan, 28/12): lo mejor y lo peor de cada jugador y quién tiene cada uno en la liga, de una temporada o de
// siempre. cada récord es un número; hacia dónde es mejor lo dice RECORD_DIRECTION

export const RECORD = {
  winStreak: 'winStreak',
  lossStreak: 'lossStreak',
  peakElo: 'peakElo',
  lowElo: 'lowElo',
  bestDay: 'bestDay',
  worstDay: 'worstDay',
  bestMatch: 'bestMatch',
  worstMatch: 'worstMatch',
  upsetWin: 'upsetWin',
  upsetLoss: 'upsetLoss',
  bigWin: 'bigWin',
  bigLoss: 'bigLoss',
  busiestDay: 'busiestDay',
  busiestSeason: 'busiestSeason',
} as const;
export type RecordKind = (typeof RECORD)[keyof typeof RECORD];
export const RECORD_KINDS = Object.values(RECORD);

/** 1 si gana el valor más alto, -1 si el más bajo (elo más bajo, peor día o partido, ganar con menos probabilidad). */
export const RECORD_DIRECTION: Record<RecordKind, 1 | -1> = {
  winStreak: 1,
  lossStreak: 1,
  peakElo: 1,
  lowElo: -1,
  bestDay: 1,
  worstDay: -1,
  bestMatch: 1,
  worstMatch: -1,
  upsetWin: -1,
  upsetLoss: 1,
  bigWin: 1,
  bigLoss: 1,
  busiestDay: 1,
  busiestSeason: 1,
};

/** de la temporada elegida o de todas. */
export const RECORD_SCOPE = { season: 'season', all: 'all' } as const;
export type RecordScope = (typeof RECORD_SCOPE)[keyof typeof RECORD_SCOPE];
export const RECORD_SCOPES = Object.values(RECORD_SCOPE);

/** si `value` supera a `held` en ese récord; a igualdad no: lo conserva quien llegó antes. */
export const beatsRecord = (kind: RecordKind, value: number, held: number | undefined): boolean =>
  held === undefined || RECORD_DIRECTION[kind] * (value - held) > 0;

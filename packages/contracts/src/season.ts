// temporadas (t#803): una por trimestre natural en hora de madrid, con clave «2026-Q4». el elo vuelve a la base en
// cada una, y dobles e individual llevan clasificación aparte
export const SEASON_TIME_ZONE = 'Europe/Madrid';
export const DAY_MS = 86_400_000;
const MONTHS_PER_SEASON = 3;
const SEASON_KEY_RE = /^(\d{4})-Q([1-4])$/;

const madridParts = new Intl.DateTimeFormat('en-CA', { timeZone: SEASON_TIME_ZONE, year: 'numeric', month: 'numeric' });
const madridDay = new Intl.DateTimeFormat('en-CA', { timeZone: SEASON_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

export interface Season {
  key: string;
  year: number;
  quarter: number;
  /** meses (1-12) en que empieza y acaba. */
  firstMonth: number;
  lastMonth: number;
}

/** clave de la temporada de un instante (ms). */
export function seasonOf(ms: number): string {
  const parts = madridParts.formatToParts(new Date(ms));
  const value = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value);
  return `${value('year')}-Q${Math.ceil(value('month') / MONTHS_PER_SEASON)}`;
}

/** día de un instante (ms) en hora de madrid, «2026-12-10»: los días de la evolución de la clasificación. */
export function dayOf(ms: number): string {
  const parts = madridDay.formatToParts(new Date(ms));
  const value = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** la temporada de una clave, o null si no es «AAAA-Qn». */
export function parseSeason(key: string): Season | null {
  const match = SEASON_KEY_RE.exec(key);
  if (!match) return null;
  const [year, quarter] = [Number(match[1]), Number(match[2])];
  const lastMonth = quarter * MONTHS_PER_SEASON;
  return { key, year, quarter, firstMonth: lastMonth - MONTHS_PER_SEASON + 1, lastMonth };
}

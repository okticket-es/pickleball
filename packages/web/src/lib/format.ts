// cómo se enseñan temporadas, fechas, porcentajes y cambios de elo, en el idioma activo
import { DAY_MS, FORMAT, parseSeason, type Format } from '@pickleball/contracts';
import * as m from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';

const PERCENT = 100;

export const seasonLabel = (key: string): string => {
  const season = parseSeason(key);
  return season ? m.season_label({ quarter: season.quarter, year: season.year }) : key;
};

/** último día de la temporada, a medianoche local. */
export const seasonEnd = (key: string): Date => {
  const season = parseSeason(key);
  return season ? new Date(season.year, season.lastMonth, 0) : new Date();
};

/** primer día de la temporada siguiente (cuando el elo vuelve a la base). */
export const nextSeasonStart = (key: string): Date => {
  const end = seasonEnd(key);
  return new Date(end.getFullYear(), end.getMonth() + 1, 1);
};

export const daysLeft = (key: string, now = Date.now()): number =>
  Math.max(0, Math.ceil((seasonEnd(key).getTime() + DAY_MS - now) / DAY_MS));

export const formatLabel = (format: Format): string =>
  format === FORMAT.doubles ? m.format_doubles() : m.format_singles();

export const percent = (fraction: number): string => m.percent({ value: Math.round(PERCENT * fraction) });

/** 0,64 o 0.64 según el idioma: los números de la cuenta del elo. */
export const decimal = (value: number): string =>
  new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export const winRate = (wins: number, losses: number): string => percent(wins + losses ? wins / (wins + losses) : 0);

export const dayMonth = (date: Date | number): string =>
  new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short' }).format(date);

export const clock = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { hour: '2-digit', minute: '2-digit' }).format(ms);

/** la medianoche local del día de `ms`: la clave de un día natural. */
export const startOfDay = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0);

/** «hoy», «ayer», «hace 3 días»… por días naturales. */
export function relativeDay(ms: number, now = Date.now()): string {
  const days = Math.round((startOfDay(ms) - startOfDay(now)) / DAY_MS);
  return new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' }).format(days, 'day');
}

/** «hoy», «ayer» o «2 dic». */
export const dayLabel = (ms: number, now = Date.now()): string =>
  Math.abs(now - ms) < 2 * DAY_MS ? relativeDay(ms, now) : dayMonth(ms);

/** «hoy», «2 dic» o, si es de otro año, «2 dic 2025». */
export const dateLabel = (ms: number, now = Date.now()): string =>
  new Date(ms).getFullYear() === new Date(now).getFullYear()
    ? dayLabel(ms, now)
    : new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(ms);

/** «hoy, 13:10» o «2 dic, 13:10». */
export const when = (ms: number, now = Date.now()): string => `${dayLabel(ms, now)}, ${clock(ms)}`;

/** «2.º» o «#2»: un puesto en la clasificación. */
export const ordinal = (rank: number): string => m.rank_ordinal({ rank });

/** «▲ 12», «▼ 3» o «= 0»; aproximado, «▲ ≈12». */
export const signedDelta = (delta: number, approx = false): string => {
  const size = approx ? m.approx({ value: Math.abs(delta) }) : String(Math.abs(delta));
  return delta > 0 ? `▲ ${size}` : delta < 0 ? `▼ ${size}` : approx ? size : '= 0';
};

export const deltaTone = (delta: number): 'up' | 'down' | 'flat' => (delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat');

export const joinNames = (names: string[]): string =>
  names.length === 2 ? m.names_join({ a: names[0]!, b: names[1]! }) : (names[0] ?? '');

/** «Ana, Pablo y Lucía»: cualquier número de nombres, en el idioma activo. */
export const listNames = (names: string[]): string => new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(names);

export const firstNames = (names: string[]): string => joinNames(names.map((n) => n.split(' ')[0] ?? n));

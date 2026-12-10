// el elo de la temporada en curso de cada jugador, por modalidad: lo que usan las previsiones del formulario y del marcador
import { ELO_BASE, FORMATS, type Format } from '@pickleball/contracts';
import { api } from '$lib/api';

export type Ratings = Record<Format, Record<number, number>>;

/** elo actual de cada jugador en cada modalidad; quien aún no ha jugado no aparece. */
export async function loadRatings(f: typeof fetch): Promise<Ratings> {
  const entries = await Promise.all(
    FORMATS.map(async (format) => {
      const { rows } = await api.standings(f, undefined, format);
      return [format, Object.fromEntries(rows.map((r) => [r.player.id, r.rating]))] as const;
    }),
  );
  return Object.fromEntries(entries) as Ratings;
}

/** el elo de cada jugador de los dos lados, con la base para quien aún no ha jugado. */
export const ratingsOf = (ratings: Ratings, format: Format, sides: number[][]): number[][] =>
  sides.map((ids) => ids.map((id) => ratings[format][id] ?? ELO_BASE));

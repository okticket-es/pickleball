// partidos de una temporada y modalidad (?season=2026-Q3&format=singles) y la lista de temporadas
import { FORMAT, FORMATS, type Format } from '@pickleball/contracts';
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, url }) => {
  const seasons = await api.seasons(fetch);
  const season = url.searchParams.get('season') ?? seasons.find((s) => s.current)?.key ?? seasons[0]!.key;
  const asked = url.searchParams.get('format');
  const format: Format = FORMATS.find((f) => f === asked) ?? FORMAT.doubles;
  return { seasons, season, format, matches: await api.matches(fetch, season, format) };
};

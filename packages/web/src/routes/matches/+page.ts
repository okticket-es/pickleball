// partidos de una temporada (?season=2026-Q3) y la lista de temporadas
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, url }) => {
  const seasons = await api.seasons(fetch);
  const season = url.searchParams.get('season') ?? seasons.find((s) => s.current)?.key ?? seasons[0]!.key;
  return { seasons, season, matches: await api.matches(fetch, season) };
};

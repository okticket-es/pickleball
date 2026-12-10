// clasificación: temporada y modalidad salen de la url (?season=2026-Q4&format=singles)
import { FORMAT, FORMATS, type Format } from '@pickleball/contracts';
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, url }) => {
  const asked = url.searchParams.get('format');
  const format: Format = FORMATS.find((f) => f === asked) ?? FORMAT.doubles;
  const season = url.searchParams.get('season') ?? undefined;
  const [standings, timeline, seasons] = await Promise.all([
    api.standings(fetch, season, format),
    api.rankTimeline(fetch, season, format),
    api.seasons(fetch),
  ]);
  return { standings, timeline, seasons };
};

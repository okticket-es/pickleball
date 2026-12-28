// récords de la liga: temporada, modalidad y periodo salen de la url (?season=2026-Q4&format=singles&scope=all)
import { FORMAT, FORMATS, RECORD_SCOPE, RECORD_SCOPES, type Format, type RecordScope } from '@pickleball/contracts';
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, url }) => {
  const asked = url.searchParams.get('format');
  const format: Format = FORMATS.find((f) => f === asked) ?? FORMAT.doubles;
  const scope: RecordScope = RECORD_SCOPES.find((s) => s === url.searchParams.get('scope')) ?? RECORD_SCOPE.season;
  const season = url.searchParams.get('season') ?? undefined;
  const [records, seasons] = await Promise.all([api.records(fetch, season, format), api.seasons(fetch)]);
  return { records, seasons, scope };
};

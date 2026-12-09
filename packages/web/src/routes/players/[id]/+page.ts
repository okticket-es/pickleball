// perfil de un jugador en una temporada y modalidad (?season=2026-Q4&format=singles), con sus partidos
import { error } from '@sveltejs/kit';
import { FORMAT, FORMATS, type Format } from '@pickleball/contracts';
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params, url }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) error(404, 'player');
  const asked = url.searchParams.get('format');
  const format: Format = FORMATS.find((f) => f === asked) ?? FORMAT.doubles;
  const season = url.searchParams.get('season') ?? undefined;
  const [profile, seasons] = await Promise.all([api.profile(fetch, id, season, format), api.seasons(fetch)]);
  // la temporada resuelta por la api (la actual si no se pide) para que sus partidos casen con el perfil
  const matches = await api.matches(fetch, profile.season, format, id);
  return { profile, seasons, matches };
};

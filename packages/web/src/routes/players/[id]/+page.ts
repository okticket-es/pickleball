// perfil de un jugador en una temporada y modalidad (?season=2026-Q4&format=singles)
import { error } from '@sveltejs/kit';
import { FORMAT, FORMATS, type Format } from '@pickleball/contracts';
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params, url }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) error(404, 'player');
  const asked = url.searchParams.get('format');
  const format: Format = FORMATS.find((f) => f === asked) ?? FORMAT.doubles;
  const [profile, seasons] = await Promise.all([
    api.profile(fetch, id, url.searchParams.get('season') ?? undefined, format),
    api.seasons(fetch),
  ]);
  return { profile, seasons };
};

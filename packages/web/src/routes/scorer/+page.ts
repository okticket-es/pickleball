// el marcador necesita a todos los jugadores para la preparación y su elo actual para las previsiones
import { api } from '$lib/api';
import { loadRatings } from '$lib/ratings';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
  const [players, ratings] = await Promise.all([api.players(fetch), loadRatings(fetch)]);
  return { players, ratings };
};

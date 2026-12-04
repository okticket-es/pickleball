// el marcador necesita a todos los jugadores para la preparación y para poner nombre a cada lado
import { api } from '$lib/api';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => ({ players: await api.players(fetch) });

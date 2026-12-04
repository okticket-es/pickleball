// spa sin ssr: el layout comprueba la sesión y, sin ella, manda a /login con la vuelta preparada
import { error, redirect } from '@sveltejs/kit';
import type { MeDto } from '@pickleball/contracts';
import { returnPath } from '@pickleball/contracts';
import { LOGIN_PATH, loginUrl } from '$lib/api';
import type { LayoutLoad } from './$types';

export const ssr = false;
export const prerender = false;

const UNAUTHORIZED = 401;

export const load: LayoutLoad = async ({ fetch, url }) => {
  const res = await fetch('/api/auth/me');
  // en /login con la sesión ya abierta (otra pestaña, una vuelta mal formada): directo a donde iba
  if (url.pathname === LOGIN_PATH) {
    if (res.ok) redirect(307, returnPath(url.searchParams.get('returnTo'), url.origin));
    return { me: null };
  }
  if (res.status === UNAUTHORIZED) redirect(307, loginUrl(url.pathname + url.search, url.origin));
  if (!res.ok) error(res.status, 'me');
  return { me: (await res.json()) as MeDto };
};

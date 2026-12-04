// spa sin ssr: el layout comprueba la sesión y, sin ella, manda a /login con la vuelta preparada
import { error, redirect } from '@sveltejs/kit';
import type { MeDto } from '@pickleball/contracts';
import { LOGIN_PATH, loginUrl } from '$lib/api';
import type { LayoutLoad } from './$types';

export const ssr = false;
export const prerender = false;

const UNAUTHORIZED = 401;

export const load: LayoutLoad = async ({ fetch, url }) => {
  if (url.pathname === LOGIN_PATH) return { me: null };
  const res = await fetch('/api/auth/me');
  if (res.status === UNAUTHORIZED) redirect(307, loginUrl(url.pathname + url.search));
  if (!res.ok) error(res.status, 'me');
  return { me: (await res.json()) as MeDto };
};

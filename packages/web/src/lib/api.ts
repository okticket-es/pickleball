// cliente de la api (mismo origen, cookie de sesión). una sesión caducada lleva a /login y vuelve aquí después
import type {
  Format,
  MatchBody,
  MatchDto,
  MeDto,
  NewPlayerBody,
  PlayerDto,
  ProfileDto,
  SeasonDto,
  StandingsDto,
} from '@pickleball/contracts';

type Fetch = typeof fetch;
const UNAUTHORIZED = 401;
export const LOGIN_PATH = '/login';

/** fallo de la api con su código (`score`, `forbidden`…), que la ui traduce. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

export const loginUrl = (returnTo: string): string => `${LOGIN_PATH}?returnTo=${encodeURIComponent(returnTo)}`;

async function request<T>(f: Fetch, method: string, path: string, body?: unknown): Promise<T> {
  const res = await f(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === UNAUTHORIZED && typeof location !== 'undefined') {
    location.assign(loginUrl(location.pathname + location.search));
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? 'error');
  return data as T;
}

const query = (params: Record<string, string | undefined>): string => {
  const entries = Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]));
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  me: (f: Fetch = fetch) => request<MeDto>(f, 'GET', '/auth/me'),
  logout: () => request<{ ok: true }>(fetch, 'POST', '/auth/logout'),
  players: (f: Fetch = fetch) => request<PlayerDto[]>(f, 'GET', '/players'),
  addPlayer: (body: NewPlayerBody) => request<PlayerDto>(fetch, 'POST', '/players', body),
  seasons: (f: Fetch = fetch) => request<SeasonDto[]>(f, 'GET', '/seasons'),
  standings: (f: Fetch, season?: string, format?: Format) =>
    request<StandingsDto>(f, 'GET', `/seasons/standings${query({ season, format })}`),
  matches: (f: Fetch, season?: string) => request<MatchDto[]>(f, 'GET', `/matches${query({ season })}`),
  createMatch: (body: MatchBody) => request<{ id: number }>(fetch, 'POST', '/matches', body),
  updateMatch: (id: number, body: MatchBody) => request<{ ok: true }>(fetch, 'PUT', `/matches/${id}`, body),
  deleteMatch: (id: number) => request<{ ok: true }>(fetch, 'DELETE', `/matches/${id}`),
  profile: (f: Fetch, id: number, season?: string, format?: Format) =>
    request<ProfileDto>(f, 'GET', `/players/${id}/profile${query({ season, format })}`),
};

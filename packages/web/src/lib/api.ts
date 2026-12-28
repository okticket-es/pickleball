// cliente de la api (mismo origen, cookie de sesión). una sesión caducada lleva a /login y vuelve aquí después
import { LOGIN_PATH, returnPath } from '@pickleball/contracts';
import type {
  Format,
  MatchBody,
  MatchDto,
  MeDto,
  NewPlayerBody,
  ProfileDto,
  RankTimelineDto,
  RecordsDto,
  RosterPlayerDto,
  SeasonDto,
  StandingsDto,
} from '@pickleball/contracts';

type Fetch = typeof fetch;
const UNAUTHORIZED = 401;
export { LOGIN_PATH };

/** fallo de la api con su código (`score`, `forbidden`…), que la ui traduce. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** la página de entrada con la vuelta ya saneada (nunca a sí misma: anidaba /login dentro de /login). */
export const loginUrl = (returnTo: string, origin: string): string =>
  `${LOGIN_PATH}?returnTo=${encodeURIComponent(returnPath(returnTo, origin))}`;

async function request<T>(f: Fetch, method: string, path: string, body?: unknown): Promise<T> {
  const res = await f(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // las cargas de una página corren en paralelo y todas reciben el 401: solo redirige quien no está ya en /login
  if (res.status === UNAUTHORIZED && typeof location !== 'undefined' && location.pathname !== LOGIN_PATH) {
    location.assign(loginUrl(location.pathname + location.search, location.origin));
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
  players: (f: Fetch = fetch) => request<RosterPlayerDto[]>(f, 'GET', '/players'),
  addPlayer: (body: NewPlayerBody) => request<RosterPlayerDto>(fetch, 'POST', '/players', body),
  seasons: (f: Fetch = fetch) => request<SeasonDto[]>(f, 'GET', '/seasons'),
  standings: (f: Fetch, season?: string, format?: Format) =>
    request<StandingsDto>(f, 'GET', `/seasons/standings${query({ season, format })}`),
  /** la clasificación tras cada partido de la temporada. */
  rankTimeline: (f: Fetch, season?: string, format?: Format) =>
    request<RankTimelineDto>(f, 'GET', `/seasons/timeline${query({ season, format })}`),
  /** quién tiene cada récord de la temporada y de siempre. */
  records: (f: Fetch, season?: string, format?: Format) =>
    request<RecordsDto>(f, 'GET', `/seasons/records${query({ season, format })}`),
  /** sin modalidad, las dos; con `player`, solo los suyos. */
  matches: (f: Fetch, season?: string, format?: Format, player?: number) =>
    request<MatchDto[]>(f, 'GET', `/matches${query({ season, format, player: player?.toString() })}`),
  createMatch: (body: MatchBody) => request<{ id: number }>(fetch, 'POST', '/matches', body),
  updateMatch: (id: number, body: MatchBody) => request<{ ok: true }>(fetch, 'PUT', `/matches/${id}`, body),
  deleteMatch: (id: number) => request<{ ok: true }>(fetch, 'DELETE', `/matches/${id}`),
  profile: (f: Fetch, id: number, season?: string, format?: Format) =>
    request<ProfileDto>(f, 'GET', `/players/${id}/profile${query({ season, format })}`),
};

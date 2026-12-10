// constantes de la api de pickleball
export const VERSION = '26w50j';
export const APP_NAME = 'pickleball';

export const DAY_MS = 86_400_000;

export const SESSION_COOKIE_NAME = 'pickleball_session';
// 90 días y deslizante: en la pista nadie quiere volver a entrar con google
export const SESSION_TTL_MS = 90 * DAY_MS;
export const SESSION_CLEANUP_INTERVAL_MS = DAY_MS;

export const GOOGLE_ISSUER = 'https://accounts.google.com';
// el cliente oauth ya es interno (solo okticket.es); esto es la segunda barrera
export const ALLOWED_EMAIL_DOMAIN = 'okticket.es';
export const OIDC_PATH = '/api/auth/oidc';
export const OIDC_CALLBACK_PATH = `${OIDC_PATH}/callback`;
export const OIDC_STATE_COOKIE = 'pickleball_oidc';
export const OIDC_STATE_TTL_S = 600;
export { LOGIN_PATH } from '@pickleball/contracts';
export const LOGIN_ERROR = { oidc: 'oidc', domain: 'domain' } as const;

// rutas de /api sin sesión
export const PUBLIC_API_PATHS = ['/api/health', '/api/version', OIDC_PATH];

// lados de un partido en match_player.side
export const SIDE = { one: 1, two: 2 } as const;

// la «racha» de la clasificación: cambio de elo de los últimos días
export const RECENT_DAYS = 7;
export const PODIUM_SIZE = 3;

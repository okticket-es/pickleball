// la cookie de sesión: httpOnly, lax y segura en producción (detrás de caddy siempre hay https)
import type { Context } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { config } from '../config.js';
import { SESSION_COOKIE_NAME } from '../constants.js';

export function setSessionCookie(c: Context, token: string, expiresAtMs: number): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.secureCookies,
    expires: new Date(expiresAtMs),
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
}

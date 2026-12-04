// entrada con google (oidc con pkce, @platform/oidc-rp): solo cuentas verificadas de okticket.es. al volver crea o
// vincula el jugador y monta la sesión con su cookie
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { createOidcClient, type OidcClient } from '@platform/oidc-rp';
import { config } from '../config.js';
import { createSession, playerForGoogle } from '../services/auth.js';
import { setSessionCookie } from './session-cookie.js';
import type { AppEnv } from '../app-env.js';
import {
  ALLOWED_EMAIL_DOMAIN,
  LOGIN_ERROR,
  LOGIN_PATH,
  OIDC_CALLBACK_PATH,
  OIDC_PATH,
  OIDC_STATE_COOKIE,
  OIDC_STATE_TTL_S,
} from '../constants.js';

let client: OidcClient | null = null;
const oidcClient = (): OidcClient =>
  (client ??= createOidcClient({
    issuer: config.oidcIssuer,
    clientId: config.oidcClientId,
    clientSecret: config.oidcClientSecret,
    redirectUri: `${config.publicBaseUrl}${OIDC_CALLBACK_PATH}`,
  }));

const stateSchema = z.object({ s: z.string(), v: z.string(), n: z.string(), r: z.string().nullable() });

// solo rutas propias: nada de redirigir fuera (open redirect)
const safeReturn = (v: string | null | undefined): string => (v?.startsWith('/') && !v.startsWith('//') ? v : '/');
const loginError = (code: string): string => `${LOGIN_PATH}?error=${code}`;
const allowed = (email: string | null, verified: boolean): email is string =>
  verified && email !== null && email.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`);

const oidc = new Hono<AppEnv>();

oidc.get('/login', async (c) => {
  const start = await oidcClient().beginLogin();
  setCookie(c, OIDC_STATE_COOKIE, JSON.stringify({ s: start.state, v: start.codeVerifier, n: start.nonce, r: c.req.query('returnTo') ?? null }), {
    path: OIDC_PATH,
    httpOnly: true,
    sameSite: 'Lax',
    secure: config.secureCookies,
    maxAge: OIDC_STATE_TTL_S,
  });
  // hd: google enseña solo las cuentas de la empresa al elegir
  return c.redirect(`${start.url}&hd=${ALLOWED_EMAIL_DOMAIN}`);
});

oidc.get('/callback', async (c) => {
  const raw = getCookie(c, OIDC_STATE_COOKIE);
  deleteCookie(c, OIDC_STATE_COOKIE, { path: OIDC_PATH });
  const saved = stateSchema.safeParse((() => {
    try {
      return JSON.parse(raw ?? '');
    } catch {
      return null;
    }
  })());
  if (!saved.success) return c.redirect(loginError(LOGIN_ERROR.oidc));
  const claims = await oidcClient()
    .completeLogin({
      code: c.req.query('code') ?? '',
      state: c.req.query('state') ?? '',
      expectedState: saved.data.s,
      codeVerifier: saved.data.v,
      nonce: saved.data.n,
    })
    .catch((err: unknown) => {
      console.error('[oidc] callback falló:', err);
      return null;
    });
  if (!claims) return c.redirect(loginError(LOGIN_ERROR.oidc));
  if (!allowed(claims.email, claims.emailVerified)) {
    console.warn(`[oidc] entrada rechazada fuera de ${ALLOWED_EMAIL_DOMAIN}: ${claims.email ?? 'sin email'}`);
    return c.redirect(loginError(LOGIN_ERROR.domain));
  }
  const player = playerForGoogle({ sub: claims.sub, email: claims.email, name: claims.name, picture: claims.picture });
  const session = createSession(player.id, c.req.header('user-agent'));
  setSessionCookie(c, session.token, session.expiresAt);
  return c.redirect(safeReturn(saved.data.r));
});

export default oidc;

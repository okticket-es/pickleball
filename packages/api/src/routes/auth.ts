// la sesión del jugador: quién soy y salir
import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { playerById } from '../queries/players.js';
import { deleteSession } from '../services/auth.js';
import { clearSessionCookie } from './session-cookie.js';
import { SESSION_COOKIE_NAME } from '../constants.js';
import type { AppEnv } from '../app-env.js';

const auth = new Hono<AppEnv>();

auth.get('/me', (c) => {
  const player = c.get('player');
  return c.json({ ...player, email: playerById(player.id)?.email ?? '' });
});

auth.post('/logout', (c) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (token) deleteSession(token);
  clearSessionCookie(c);
  return c.json({ ok: true });
});

export default auth;

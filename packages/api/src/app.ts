// la api de pickleball sobre el hono base de @platform/core-api: todo /api pide sesión salvo salud, versión y la
// entrada con google; la spa estática va al final
import { createPlatformApp, mountSpa, sessionGate } from '@platform/core-api';
import type { PlatformSession } from '@platform/auth';
import type { PlayerDto } from '@pickleball/contracts';
import oidc from './routes/oidc.js';
import auth from './routes/auth.js';
import players from './routes/players.js';
import matches from './routes/matches.js';
import seasons from './routes/seasons.js';
import { setSessionCookie } from './routes/session-cookie.js';
import { validateSession } from './services/auth.js';
import { PUBLIC_API_PATHS, SESSION_COOKIE_NAME, VERSION } from './constants.js';
import type { AppEnv } from './app-env.js';

// sin openobserve en gw-ia: nada que reenviar desde el navegador
const app = createPlatformApp<AppEnv>({ clientTelemetry: false });

app.use(
  '/api/*',
  sessionGate<AppEnv, PlatformSession<PlayerDto>>({
    cookieName: SESSION_COOKIE_NAME,
    validate: validateSession,
    isPreAuth: (path) => PUBLIC_API_PATHS.some((p) => path === p || path.startsWith(`${p}/`)),
    hydrate: (c, session, next) => {
      c.set('player', session.user);
      // expiración deslizante: la cookie acompaña a la sesión
      setSessionCookie(c, session.token, session.expiresAt);
      return next();
    },
  }),
);

app.get('/api/health', (c) => c.json({ status: 'ok', version: VERSION }));
app.get('/api/version', (c) => c.json({ version: VERSION }));
app.route('/api/auth/oidc', oidc);
app.route('/api/auth', auth);
app.route('/api/players', players);
app.route('/api/matches', matches);
app.route('/api/seasons', seasons);

mountSpa(app);

export default app;

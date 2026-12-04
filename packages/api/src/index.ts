// arranque: .env, telemetría (logs con traza; sin export si no hay OTEL_EXPORTER_OTLP_ENDPOINT), base de datos con
// sus migraciones, limpieza de sesiones y servidor http con cierre ordenado
import { loadAppEnv, startApiServer } from '@platform/core-api';
import { every, initTelemetry } from '@platform/observability';
import app from './app.js';
import { closeDb, getDb } from './db/connection.js';
import { cleanupExpiredSessions } from './services/auth.js';
import { APP_NAME, SESSION_CLEANUP_INTERVAL_MS, VERSION } from './constants.js';

loadAppEnv(import.meta.url);
initTelemetry({ service: APP_NAME, version: VERSION });
getDb();

const stopCleanup = every('sweep sessions', SESSION_CLEANUP_INTERVAL_MS, cleanupExpiredSessions);

startApiServer(app, {
  name: APP_NAME,
  version: VERSION,
  onShutdown: stopCleanup,
  afterClose: () => closeDb(),
});

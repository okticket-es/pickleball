// conexión sqlite sobre la factoría de @platform/db: wal, pragmas y migraciones al abrir
import { createSqliteDb, type SqliteDbHandle } from '@platform/db';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import * as schema from './schema.js';

const here = dirname(fileURLToPath(import.meta.url));
let handle: SqliteDbHandle<typeof schema> | null = null;

/** la conexión única del proceso; la primera llamada aplica las migraciones. */
export function getDb() {
  handle ??= createSqliteDb({
    schema,
    defaultPath: './data/pickleball.db',
    // dev: src/db/migrations; prod (bundle en dist/): dist/db/migrations
    migrationsCandidates: [resolve(here, 'migrations'), resolve(here, 'db/migrations')],
  });
  return handle.db;
}

export function closeDb(): void {
  handle?.close();
  handle = null;
}

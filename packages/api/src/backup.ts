// copia en caliente de la base con la api de copia de sqlite (nunca el fichero con su wal a medias). la lanza la
// copia horaria de gw-ia dentro del contenedor (ia01-config, copia-horaria.sh): node dist/backup.js <destino>
import Database from 'better-sqlite3';
import { resolve } from 'path';

const [destination] = process.argv.slice(2);
if (!destination) throw new Error('uso: node dist/backup.js <destino>');
const source = resolve(process.cwd(), process.env.DATABASE_PATH || './data/pickleball.db');
const db = new Database(source, { readonly: true, fileMustExist: true });
await db.backup(destination);
db.close();
console.log(`[backup] ${source} → ${destination}`);

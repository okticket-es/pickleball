import { defineConfig } from 'tsup';

export default defineConfig({
  // backup es el segundo entry: la copia horaria de gw-ia lo lanza dentro del contenedor
  entry: ['src/index.ts', 'src/backup.ts'],
  format: ['esm'],
  dts: false,
  clean: true,
  // @platform/* y @pickleball/contracts se publican como fuente ts: van dentro del bundle
  noExternal: [/^@platform\//, /^@pickleball\//],
});

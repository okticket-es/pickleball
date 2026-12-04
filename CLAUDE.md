# pickleball

app de partidos de pickleball de okticket (duckhunt t#803): clasificación con elo por temporada, marcador en vivo,
cara a cara y compañeros. corre en gw-ia (clúster ia01), solo para la oficina y el tailnet:
https://pickleball.ia.okticket.io. diseño original: https://claude.ai/artifact/LXvsPdLwfvpzBLfKt9xtfT

## estructura

- `packages/contracts`: reglas y vocabulario compartidos por api y web (partido a 7 con 2 de ventaja, elo, la máquina
  de estados del marcador, temporadas, nombres, tipos de la api). puro, con tests (`*.test.ts`)
- `packages/api`: hono + drizzle + better-sqlite3 sobre `platform/` (submódulo: core-api, db, auth, oidc-rp,
  observability). capas `db ← queries ← services ← routes`; las rutas solo validan y llaman
- `packages/web`: sveltekit 5 estática (runes), pwa, textos en `messages/{es,en}.json` (paraglide, base es)

## reglas que no se ven en el código suelto

- el elo no se guarda: `services/ratings.ts` repite la temporada desde 1000 en cada lectura (cacheado hasta la
  siguiente escritura). una corrección o un borrado arregla todo lo posterior
- elo por resultado (decisión de juan): resultado = 0,5 ± 0,5 × margen / 7, cambio = 32 × (resultado − esperado). un
  favorito que gana por poco puede perder puntos. dobles: media del equipo
- temporada = trimestre natural en hora de madrid (`2026-Q4`); dobles e individual llevan elo aparte
- entrada solo con google, cuentas verificadas de okticket.es (cliente oauth interno del proyecto `ia01-515710`)
- un partido lo pueden corregir o borrar quien lo registró y quienes jugaron

## navegación (una sola regla para toda pantalla nueva)

- cabecera `AppBar` en todas (salvo /login): marino, mismo alto. en una pestaña (clasificación, partidos, marcador,
  perfil propio) lleva la marca; en una pantalla que cuelga de otra (registrar o corregir partido → partidos; perfil de
  otro → clasificación) lleva volver a su pestaña. a la derecha, `SeasonPicker` donde la pantalla es de una temporada
- `TabBar` siempre (salvo /login), con la pestaña madre marcada en las que cuelgan
- cuerpo `.page` claro; lo destacado en `.card-navy`; la acción principal en verde (`Fab` en las listas)
- temporada y modalidad son filtros de la url (`setSearchParams`, sin apilar historial), nunca pantallas

## comandos

```bash
pnpm dev              # api (tsx watch, :3000) + web (vite, proxy de /api)
pnpm test             # contracts + api (node:test con tsx)
pnpm check            # tsc de la api + svelte-check de la web
pnpm build            # web → static → api
pnpm db:generate --name=<slug>   # migración tras cambiar db/schema.ts
pnpm run deploy       # imagen aquí → docker load en gw-ia → compose up (solo commits)
```

## despliegue

- `/srv/pickleball` en gw-ia: compose, `.env` (OIDC_CLIENT_ID/SECRET) y volumen `pickleball-datos`. el compose vive
  en `~/okt/ia01-config/ansible/ficheros/pickleball/`; caddy (sitio `pickleball.ia.okticket.io`) lo alcanza por la red
  `ia-pickleball`. cambios ahí, por commit en ia01-config y `desplegar-gateway.yml`
- la copia horaria de gw-ia saca la base con `node dist/backup.js` dentro del contenedor (api de copia de sqlite)
- la fallback 200.html se lee al arrancar: un build nuevo pide reiniciar el proceso (el deploy lo hace)

## estilo

comentarios en español lowercase, código en inglés, sin magic numbers (constantes en `constants.ts` / contracts),
ningún texto de usuario fuera de `messages/`. commits en conventional commits en español con el ticket (t#803).

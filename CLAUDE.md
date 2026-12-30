# pickleball

app de partidos de pickleball de okticket (duckhunt t#803): clasificación con elo por temporada, marcador en vivo,
cara a cara y compañeros. corre en gw-ia (clúster ia01), solo para la oficina y el tailnet:
https://pickleball.ia.okticket.io. diseño original: https://claude.ai/artifact/LXvsPdLwfvpzBLfKt9xtfT

## estructura

- `packages/contracts`: reglas y vocabulario compartidos por api y web (partido a 7 con 2 de ventaja, elo, las
  probabilidades del marcador en vivo, el sorteo de partidos, temporadas, nombres, tipos de la api). puro, con tests (`*.test.ts`)
- `packages/api`: hono + drizzle + better-sqlite3 sobre `platform/` (submódulo: core-api, db, auth, oidc-rp,
  observability). capas `db ← queries ← services ← routes`; las rutas solo validan y llaman
- `packages/web`: sveltekit 5 estática (runes), pwa, textos en `messages/{es,en}.json` (paraglide, base es)

## reglas que no se ven en el código suelto

- el elo no se guarda: `services/ratings.ts` repite la temporada desde 1000 en cada lectura (cacheado hasta la
  siguiente escritura). una corrección o un borrado arregla todo lo posterior
- elo (decisiones de juan, 09/12; regla en `contracts/src/elo.ts`): cada jugador espera ganar según SU elo frente a la
  media de los rivales; en dobles, con el compañero a la mitad de peso (`effectiveRatings`, (2 × suyo + compañero) / 3,
  juan 23/12: ganar con uno mucho peor da más), gana 1 o pierde 0 y el cambio es 64 × factor × (resultado − esperado).
  factor = el margin of victory de fivethirtyeight: ln(margen + 1) / ln(3) (×1 al ganar por 2, ×1,89 con 7–0) ×
  2,2 / (ventaja de elo del ganador × 0,001 + 2,2) × 7 / puntos del ganador si pasa de 7 (`extraTimeFactor`, juan 23/12:
  8–6 ×0,88, 14–12 ×0,5; vale para todos los partidos, también los anteriores). quien gana nunca pierde puntos; no es de
  suma cero
- ausencias (juan, 23/12; `absencePenalty` en `elo.ts`, aplicadas en `services/ratings.ts`): al acabar cada día con
  partidos de la modalidad, quien está en la tabla y no jugó suma una ausencia; pasadas `ABSENCE_GRACE_DAYS` seguidas,
  cada una cuesta `ABSENCE_PENALTY`. un día cuenta cuando ya ha pasado (la repetición depende del día de hoy: su caché
  también), nunca cae en el «hoy» de la clasificación y sale en la curva de elo del perfil (`EloPoint.absentAt`)
- marcador en vivo (juan, 10/12): sin saque, solo cuenta puntos. enseña la probabilidad de ganar de cada lado y el elo
  esperado de cada jugador si gana y si pierde (`contracts/src/live-odds.ts`: puntos independientes calibrados para que
  el 0–0 dé la probabilidad de elo). el elo va aproximado (≈, el esperado sobre cómo puede acabar) salvo el del lado a
  un punto de ganar, que es el exacto de cerrarlo con ese punto y va resaltado (juan, 28/12). en juego la pantalla no
  se desplaza: los equipos llenan lo que queda entre las barras
- sorteo (juan, 15/12; `contracts/src/draw.ts`, en «Sortear» de la preparación del marcador): de los presentes, la ronda
  más igualada con azar. descansa quien no cabe en un partido completo: quien más partidos lleva hoy (`playedToday` de la
  lista de jugadores, juan 22/12) y, a igualdad, al azar, sin mirar el elo; el resto se reparte
  hacia el 50 % de `sideChance` (la previsión del marcador a 0–0) y se elige al azar entre los repartos a menos de
  `DRAW_SLACK` del mejor. en cada partido el favorito va primero y juega en el lado pequeño de la pista, el peor
  (`SMALL_SIDE`, juan 23/12). presentes y última ronda en localStorage para jugar sus partidos seguidos
- revancha (juan, 22/12): al acabar en el marcador, «Guardar y revancha» guarda y vuelve a 0–0 con los mismos equipos;
  tras apuntar un partido, el aviso de guardado lleva «Revancha» al formulario con los mismos equipos y sin resultado
- puestos: la repetición deja la tabla tras cada partido (`ratings.ts`) y `ranked` (`season-stats.ts`) la ordena como la
  clasificación (elo, victorias, nombre). de ahí salen el puesto de antes y de después de cada partido y la evolución
  (`GET /seasons/timeline`, por días de juego en hora de madrid; la gráfica no escribe los cambios de puesto, se leen en las líneas): un orden distinto en otro sitio haría que no casaran
- elo movido (`RankStep.eloMoved`, juan 30/12: en la línea del día de la evolución, sin tarjeta propia; el primer día, sin
  gráfica, la línea va sola): lo que ganó o perdió cada jugador en los partidos de ese día, sumado sin signo; las ausencias no cuentan
- récords (juan, 28/12; `services/records.ts`, vocabulario en `contracts/src/records.ts`): lo mejor y lo peor de cada
  jugador (sección del perfil) y quién tiene cada uno en la liga (`/records`, desde la clasificación), de la temporada o
  de siempre (`?scope=all`). salen de repetir las temporadas en orden y las rachas siguen de una a otra; a igualdad lo
  conserva quien llegó antes y lo comparten quienes llegaron en el mismo partido. lo bueno solo cuenta si es bueno (un
  día que sumó, un partido ganado) y lo malo si es malo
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
- escritorio (juan, 28/12; maqueta https://claude.ai/artifact/HMdjmWJLaqcTg2x23Zz5TR): desde 1024 px, el mismo corte en
  todas las `@media`, las pestañas (`lib/nav.ts`) y «Registrar partido» van en la `AppBar`, sin `TabBar` ni `Fab`; el
  título y volver bajan al cuerpo con `PageHead`, que en el móvil solo deja sus filtros. el cuerpo llega a
  `--desktop-max` y las pantallas van a dos columnas (`.split` con `.stack`, que en el móvil no se notan);
  `.mobile-only` / `.desktop-only` para lo que solo existe en una
- sin pistas en la ui (juan, 10/12): ni textos de ayuda, ni tooltips, ni líneas de reglas («a 7, gana por 2»).
  errores, vacíos y la página /elo sí

## comandos

```bash
pnpm dev              # api (tsx watch, :3000) + web (vite, proxy de /api)
pnpm test             # contracts + api (node:test con tsx)
pnpm check            # tsc de la api + svelte-check de la web
pnpm build            # web → static → api
pnpm db:generate --name=<slug>   # migración tras cambiar db/schema.ts
pnpm run deploy       # imagen aquí → docker load en gw-ia → compose up (solo commits)
```

## flujo de cada cambio (juan, 10/12: siempre, sin preguntar)

verificado un cambio (`pnpm check`, `pnpm test`, `pnpm build` y, si se ve, probado en el navegador), sin pedir permiso:
1. commit: conventional en español con t#803 y el trailer `Co-Authored-By` del modelo, con
   `git -c commit.gpgsign=false commit --no-verify`
2. `pnpm run version:bump` y su commit `chore: <versión> (t#803)`
3. `git push` (origin = github `okticket-es/pickleball`, privado; push a main incluido)
4. `pnpm run deploy` y comprobar que la salud da la versión nueva

un cambio que no toca la app (solo docs) se commitea y se sube, sin versión ni deploy

## despliegue

- `/srv/pickleball` en gw-ia: compose, `.env` (OIDC_CLIENT_ID/SECRET) y volumen `pickleball-datos`. el compose vive
  en `~/okt/ia01-config/ansible/ficheros/pickleball/`; caddy (sitio `pickleball.ia.okticket.io`) lo alcanza por la red
  `ia-pickleball`. cambios ahí, por commit en ia01-config y `desplegar-gateway.yml`
- la copia horaria de gw-ia saca la base con `node dist/backup.js` dentro del contenedor (api de copia de sqlite)
- la fallback 200.html se lee al arrancar: un build nuevo pide reiniciar el proceso (el deploy lo hace)

## estilo

comentarios en español lowercase, código en inglés, sin magic numbers (constantes en `constants.ts` / contracts),
ningún texto de usuario fuera de `messages/`. commits en conventional commits en español con el ticket (t#803).

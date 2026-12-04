#!/usr/bin/env bash
# despliega pickleball en gw-ia (t#803): gw-ia no tiene el código ni credenciales de github, así que la imagen se
# construye aquí, viaja por ssh y se recrea el contenedor de /srv/pickleball. ese compose (red, volumen, .env) vive en
# ia01-config, ansible/ficheros/pickleball. solo se despliegan commits: la imagen lleva el suyo en una etiqueta
# uso: pnpm run deploy        (DEPLOY_HOST=otro para otro equipo)
set -euo pipefail

readonly HOST=${DEPLOY_HOST:-gw-ia-prep} # entra como ia, dueño de /srv/pickleball
readonly STACK=/srv/pickleball
readonly IMAGE=pickleball
readonly HEALTH_URL=https://pickleball.ia.okticket.io/api/health

cd "$(dirname "$0")/.."
[[ -z $(git status --porcelain) ]] || { echo "!! hay cambios sin commit: solo se despliegan commits" >&2; exit 1; }
version=$(sed -n "s/^export const VERSION = '\(.*\)';/\1/p" packages/api/src/constants.ts)
revision=$(git rev-parse --short HEAD)

echo "== imagen $IMAGE:$version ($revision)"
docker build --pull --label "org.opencontainers.image.revision=$revision" -t "$IMAGE:$version" -t "$IMAGE:latest" .

echo "== carga en $HOST"
docker save "$IMAGE:$version" "$IMAGE:latest" | gzip -1 | ssh "$HOST" 'gunzip | docker load'

echo "== arranque en $HOST:$STACK"
ssh "$HOST" "cd $STACK && docker compose up -d --wait"

echo "== salud"
curl -fsS "$HEALTH_URL"
echo

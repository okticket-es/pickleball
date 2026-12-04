# imagen de pickleball (t#803): una sola app node (api hono + spa estática). se construye en el portátil y se carga en
# gw-ia (scripts/deploy.sh); el compose que la arranca vive en ia01-config (ansible/ficheros/pickleball)

# ---- base: pnpm y lo que compila better-sqlite3 si no hay binario ----
FROM node:22-slim AS base
RUN npm install -g pnpm@11.5.0 && apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/contracts/package.json packages/contracts/
COPY platform/ platform/

# ---- dependencias de producción de la api: el bundle (tsup) ya lleva dentro @platform/* y @pickleball/contracts ----
FROM base AS deps
RUN pnpm install --frozen-lockfile --prod --filter @pickleball/api

# ---- build: web → static → api ----
FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# ---- producción: sin herramientas de build, como node ----
FROM node:22-slim AS production
WORKDIR /app/packages/api
COPY --from=deps /app/node_modules /app/node_modules
COPY --from=deps /app/packages/api/node_modules node_modules
COPY --from=build /app/packages/api/dist dist
COPY --from=build /app/packages/api/static static
RUN mkdir -p /app/data && chown node:node /app/data
USER node
ENV NODE_ENV=production PORT=3000 DATABASE_PATH=/app/data/pickleball.db
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]

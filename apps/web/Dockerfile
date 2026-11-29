# syntax=docker/dockerfile:1
# Build context is the repo root
FROM node:26.13.1-alpine3.24 AS base
RUN npm install -g pnpm@12.23.0
WORKDIR /app

FROM base AS prune
RUN npm install -g turbo@2.11.13
COPY . .
RUN turbo prune @eks-app/web --docker

FROM base AS build
COPY --from=prune /app/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY --from=prune /app/out/full/ .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm exec turbo run build --filter=@eks-app/web

# Standalone output already holds the traced node_modules
FROM node:26.13.1-alpine3.24 AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]

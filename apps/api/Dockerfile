# syntax=docker/dockerfile:1
# Build context is the repo root
FROM node:26.13.1-alpine3.24 AS base
RUN npm install -g pnpm@12.23.0
WORKDIR /app

FROM base AS prune
RUN npm install -g turbo@2.11.13
COPY . .
RUN turbo prune @eks-app/api --docker

# Dependency layers only change with the lockfile
FROM base AS deps
COPY --from=prune /app/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile

FROM base AS prod-deps
COPY --from=prune /app/out/json/ .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile --prod

FROM deps AS build
COPY --from=prune /app/out/full/ .
RUN pnpm exec turbo run build --filter=@eks-app/api

FROM node:26.13.1-alpine3.24 AS runtime
ENV NODE_ENV=production
WORKDIR /app
# RDS CA bundle for verified TLS to PostgreSQL
ADD --chmod=644 --checksum=sha256:90a6f1a7978a1b1b096dca6c57511ca48d3b8cf052f8e704baf358f34ea2f21b \
    https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/certs/rds-global-bundle.pem
COPY --from=prod-deps --chown=node:node /app/ ./
COPY --from=build --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]

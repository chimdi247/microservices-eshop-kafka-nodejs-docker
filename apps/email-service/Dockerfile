# syntax=docker/dockerfile:1
# Build context MUST be the monorepo root:
#   docker build -f apps/email-service/Dockerfile .
# This is handled automatically by the root docker-compose.yml.

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable

# ---- Prune the monorepo down to what email-service actually needs ----
FROM base AS pruner
WORKDIR /app
RUN npm install -g turbo@2.5.6
COPY . .
RUN turbo prune email-service --docker

# ---- Install deps + build ----
FROM base AS installer
WORKDIR /app

COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .

# email-service depends on @repo/types -> @repo/product-db, which needs its
# Prisma client generated before TypeScript will resolve it.
RUN pnpm --filter=@repo/product-db exec prisma generate

# ---- Runtime image ----
FROM base AS runner
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 appuser

COPY --from=installer /app .

USER appuser

ENV NODE_ENV=production
# No HTTP server here -- email-service is a pure Kafka consumer.

CMD ["pnpm", "--filter=email-service", "start"]

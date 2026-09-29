# syntax=docker/dockerfile:1
# Build context MUST be the monorepo root:
#   docker build -f apps/product-service/Dockerfile .
# This is handled automatically by the root docker-compose.yml.

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable

# ---- Prune the monorepo down to what product-service actually needs ----
FROM base AS pruner
WORKDIR /app
RUN npm install -g turbo@2.5.6
COPY . .
RUN turbo prune product-service --docker

# ---- Install deps + build ----
FROM base AS installer
WORKDIR /app

COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .

# Generate the Prisma client so TypeScript/runtime can resolve @repo/product-db.
# (Table creation itself happens at container start via `prisma migrate deploy`,
# see docker-entrypoint.sh — this step only generates the typed client.)
RUN pnpm --filter=@repo/product-db exec prisma generate

# ---- Runtime image ----
FROM base AS runner
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 appuser

COPY --from=installer /app .
COPY apps/product-service/docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

USER appuser

ENV NODE_ENV=production
EXPOSE 8004

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["pnpm", "--filter=product-service", "start"]

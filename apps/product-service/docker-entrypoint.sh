#!/bin/sh
set -e

echo "[product-service] Applying database migrations..."
pnpm --filter=@repo/product-db exec prisma migrate deploy

echo "[product-service] Migrations applied. Starting service..."
exec "$@"

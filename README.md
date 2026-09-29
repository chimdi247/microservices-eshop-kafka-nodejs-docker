# microservices-eshop-kafka-nodejs-docker

An event-driven e-commerce platform built as a pnpm/Turborepo monorepo.

## Architecture

| App/Package        | Type                         | Role                                           |
|---------------------|-------------------------------|-------------------------------------------------|
| `apps/client`       | Next.js                       | Customer-facing storefront                      |
| `apps/admin`        | Next.js                       | Admin dashboard                                 |
| `apps/auth-service` | Express + Clerk                | User management, publishes auth events to Kafka |
| `apps/product-service` | Express + Prisma/Postgres  | Product & category catalog                      |
| `apps/order-service`   | Fastify + Mongoose/MongoDB | Orders, carts, order-chart analytics            |
| `apps/payment-service` | Hono + Stripe              | Checkout sessions, payment webhooks             |
| `apps/email-service`   | Kafka consumer + Nodemailer| Transactional emails                            |
| `packages/kafka`    | shared                        | Kafka client/producer/consumer helpers          |
| `packages/product-db` | shared                       | Prisma schema/client for Postgres               |
| `packages/order-db`   | shared                        | Mongoose schema/connection for MongoDB          |
| `packages/types`    | shared                         | Cross-service TypeScript/zod types              |

Services communicate synchronously over HTTP and asynchronously over Kafka
(e.g. `order.created` events consumed by `email-service`).

## Running everything with Docker

The whole stack — Kafka, Postgres, MongoDB, and all 7 apps — is defined in a
single `docker-compose.yml` at the repo root. See **[README.docker.md](./README.docker.md)**
for the full deployment guide, including how database migrations are applied
automatically on startup.

Quick start:

```bash
cp .env.example .env   # fill in real values first
docker compose up -d --build
```

## Local (non-Docker) development

Each app also has its own `.env.example` for running it directly with
`pnpm dev` against locally-running dependencies. Install once at the repo
root, then run whichever app/service you're working on:

```bash
pnpm install
pnpm --filter=product-service dev
```

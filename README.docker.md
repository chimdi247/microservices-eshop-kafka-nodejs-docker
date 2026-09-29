# Deploying with Docker Compose

One `docker-compose.yml` at the repo root runs the entire platform: Kafka
(KRaft mode, single broker), Kafka UI, Postgres, MongoDB, and all 7
application services, each built from its own multi-stage `Dockerfile`.

## 1. Prerequisites on the Ubuntu VM

```bash
# Docker Engine + Compose plugin (Ubuntu 22.04/24.04)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER   # log out/in after this
docker compose version          # should print v2.x
```

Open the ports you plan to expose (by default: 3002, 3003, 8001-8004, 8080)
in your cloud provider's firewall/security group in addition to Ubuntu's own
firewall (`ufw`), if enabled.

## 2. Get the code onto the VM

```bash
git clone <your-repo-url>
cd microservices-eshop-kafka-nodejs-docker-main
```

## 3. Configure environment variables

```bash
cp .env.example .env
nano .env
```

Fill in real values for every variable — see the comments in `.env.example`
for what each one is and where to get it (Clerk, Stripe, Google OAuth,
Cloudinary). Two things matter most:

- **`POSTGRES_PASSWORD` / `MONGO_ROOT_PASSWORD`** — set strong values; these
  are your database credentials.
- **Every `NEXT_PUBLIC_*_SERVICE_URL`** — these get compiled into the
  browser-side JavaScript bundle, so they must use your VM's **public** IP
  or domain (e.g. `http://203.0.113.10:8004`), not `localhost` and not the
  internal Docker service names like `product-service`. If you change these
  later, you must rebuild the `client`/`admin` images (see below) — editing
  `.env` alone won't update an already-built frontend image.

## 4. Build and start

```bash
docker compose up -d --build
```

First build takes a while (pulls base images, installs dependencies, builds
two Next.js apps). Watch progress with:

```bash
docker compose logs -f
```

## 5. Database tables are created automatically

- **Postgres (product-service):** `product-service`'s container entrypoint
  runs `prisma migrate deploy` against `packages/product-db/prisma/migrations`
  every time the container starts, before the app boots. This applies any
  pending migrations idempotently — safe to restart the container repeatedly.
  You don't need to run anything by hand.
- **MongoDB (order-service):** Mongoose has no formal migration step;
  collections and indexes are created automatically the first time
  order-service writes to them. Nothing to run manually here either.

To confirm migrations applied:

```bash
docker compose logs product-service | grep -i migrat
```

## 6. Check everything is healthy

```bash
docker compose ps
```

Every service defines a healthcheck; `docker compose ps` will show
`healthy`/`unhealthy` once containers have started. If something is stuck:

```bash
docker compose logs <service-name>
```

## 7. Common operations

```bash
# Rebuild + restart a single service after a code change
docker compose up -d --build product-service

# Rebuild the frontends after changing a NEXT_PUBLIC_* value in .env
docker compose up -d --build client admin

# Tear everything down (keeps named volumes / data)
docker compose down

# Tear down AND wipe database data
docker compose down -v
```

## Design notes / what this compose file assumes

- **Single Kafka broker (KRaft mode).** Fine for one VM; not
  fault-tolerant. For production-grade durability you'd want a 3-broker
  cluster and `KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR` > 1 — out of scope for
  a single-host deployment.
- **Postgres and MongoDB are not exposed to the host.** They're reachable
  only from other containers on the `eshop-network` bridge network, which is
  the right default for a public-facing VM. If you need to connect a GUI
  client from your laptop, temporarily add a `ports:` mapping to the
  relevant service or tunnel over SSH.
- **No reverse proxy / TLS is configured.** Everything is served over plain
  HTTP on the ports listed in `.env.example`. For a real deployment, put
  Nginx/Caddy/Traefik in front (or a cloud load balancer) to terminate TLS
  and proxy to these container ports — not included here to keep this
  compose file focused on making the app itself run correctly.
- **`turbo prune` keeps images lean.** Each Dockerfile prunes the monorepo
  down to just the workspace packages that app actually needs before
  installing, rather than installing the entire monorepo's dependencies into
  every image.

## Improvements made while wiring this up

The uploaded project had several issues that would have prevented it from
running at all; these were fixed as part of adding Docker support (see the
in-chat summary for the full list, or diff against the original zip):

- Unresolved git merge-conflict markers left in ~10 source files (the code
  as uploaded would not compile).
- A hardcoded external IP address baked into Kafka broker addresses and CORS
  origins — now all configurable via environment variables.
- Real-looking secrets committed to the repo (a MongoDB Atlas connection
  string, Clerk test keys, Stripe publishable keys) — moved to environment
  variables. **Rotate the MongoDB Atlas password and Clerk keys that were in
  the zip**, since they were exposed in version control.
- A Kafka client in `auth-service` was mislabeled with `clientId:
  "email-service"`.
- Inconsistent ports across merge branches — standardized and made
  configurable via `PORT`.
- Backend services relied on `pnpm dlx tsx` to run in production, which
  re-downloads `tsx` from the registry on every container start — pinned as
  a real dependency instead.

## Possible follow-ups (not done here)

- `@repo/types` currently depends on both `@repo/product-db` and
  `@repo/order-db`, so every backend service's Docker build pulls in Prisma
  even if that service never touches Postgres. Splitting `@repo/types` into
  per-domain type packages would shrink build times and image graphs.
- Add a CI pipeline that builds these images and runs `docker compose config`
  / a smoke test on every PR.
- Add resource limits (`deploy.resources`) to the compose file once you know
  your VM's actual CPU/RAM budget.

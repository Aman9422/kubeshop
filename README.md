# kubeshop

A small e-commerce demo built to practise container and Kubernetes delivery: a FastAPI API, a plain-JavaScript storefront served by unprivileged nginx, and PostgreSQL.

**Status: work in progress.** The local Docker Compose stack and a GitHub Actions CI pipeline (API tests, migrations on PostgreSQL, frontend checks, Compose smoke test) are in place. Kubernetes (kind) manifests and monitoring are not done yet. Tagged releases publish container images to GHCR.

## What it is, and what it is not

A microservices-style demo with three services. Customers can browse products, register and log in, and place orders. Orders are saved, but nothing is charged or shipped. It is not a SaaS product: there are no payments, no multi-tenancy and no admin area.

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|127.0.0.1:8081| W[web: nginx, port 8080]
  W -->|/api/*| A[api: FastAPI, port 8000]
  A --> D[(db: PostgreSQL 17)]
  M[migrate: one-shot Alembic job] --> D
```

Only `web` is published to the host, and only on loopback. `db` and `api` are reachable only inside the Compose network.

## Run it locally

Requirements: Docker Desktop (Compose v2) and PowerShell or a similar shell.

```powershell
Copy-Item .env.example .env
# edit .env: set a real POSTGRES_PASSWORD and JWT_SECRET (any long random strings)
docker compose up -d --build
```

Open http://127.0.0.1:8081. Stop with `docker compose down` (data is kept in the `pgdata` volume). `docker compose down -v` also deletes the data.

## Design notes

- The API is stateless: login uses signed JWTs, and nothing is kept in memory between requests.
- Prices and totals are always computed on the server. The browser only sends product ids and quantities.
- Database migrations run as a separate one-shot service before the API starts.
- `/api/v1/healthz` says the process is alive. `/api/v1/readyz` also checks the database. They are separate on purpose, so a database outage stops traffic without restarting the API.
- Containers run as non-root users. The API has a read-only root filesystem, and API and web drop all Linux capabilities.
- Required settings are checked at startup. A missing `DATABASE_URL` or `JWT_SECRET` stops the API immediately.
- Base images are pinned by digest.

## What has been tested

- API: 29 pytest tests (in-memory SQLite). Migrations and the full order flow were also run against real PostgreSQL.
- Frontend: 17 unit tests (`node --test`) for the cart and product-art logic.
- Compose: start-up order, health checks, the readiness check during a database outage, and data persistence after `docker compose down` and `up`.
- CI (GitHub Actions) runs on every pull request and every push to main: API tests, migrations up, down and up again on PostgreSQL, frontend syntax, unit tests and pattern checks, and a Compose smoke test (register, login, order, non-root and read-only checks) and a Compose smoke test (register, login, order, non-root and read-only checks), plus a gitleaks scan of the full Git history. Dependabot proposes weekly updates for actions, base images and Python packages.
- Release v0.1.0: the tag build passed the on-main guard, the full CI and both publish jobs. Both images were pulled without logging in and run as non-root (uid 10001 for the API, uid 101 for web).

## Not tested, and limits

- No automated browser tests. The UI was checked by hand and with ad-hoc scripts.
- No Kubernetes deployment yet. Images are linux/amd64 only and are not yet scanned for vulnerabilities or signed.
- Unit tests use SQLite, not PostgreSQL.
- Not production-hardened: no TLS, no rate limiting, no backups.
- With the database container stopped, /readyz took 4 to 8 seconds to return 503 in Compose (measured with curl). The cause has not been investigated; it will be re-measured in Kubernetes

## Credits

Product photos are from Unsplash (Unsplash License). Sources are listed in `frontend/public/img/photos/SOURCES.md`. Fonts (Instrument Serif and Inter) are under the SIL Open Font License; the licence texts are in `frontend/public/fonts/`.

## Container images

Pushing a version tag such as `v0.1.0` runs the Release workflow. It checks that the commit is on `main`, re-runs the full CI, then builds and pushes two linux/amd64 images to GitHub Container Registry. Image tags are `0.1.0`, `0.1` and `sha-<commit>`. There is no `latest` tag.

- `ghcr.io/aman9422/kubeshop-api`
- `ghcr.io/aman9422/kubeshop-web`

Digests of v0.1.0:

- api: `sha256:951a2fde004cd6d94168489fdad21116a984de1334bd9a4ea31b5c03e85cfba7`
- web: `sha256:f65897c9950fc036e2f7031774c05c992d8a4950053b2662416f05f983e9fff5`

The packages are public, so no login is needed:

```powershell
docker pull ghcr.io/aman9422/kubeshop-api:0.1.0
```
# kubeshop

A small e-commerce demo built to practise container and Kubernetes delivery: a FastAPI API, a plain-JavaScript storefront served by unprivileged nginx, and PostgreSQL.

**Status: work in progress.** The local Docker Compose stack, a GitHub Actions CI pipeline and published container images are in place, and the app runs on a local kind (Kubernetes) cluster. Scaling, rolling-update and troubleshooting demos, and monitoring, are not done yet.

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
- Kubernetes (kind): all pods were admitted under the Pod Security Standard restricted. PostgreSQL kept a test row after its pod was deleted. After the kind node container was restarted unexpectedly, PostgreSQL recovered from its write-ahead log. The migration Job completed (schema revision a8079fcea491, 6 products), both API replicas and both web replicas became Ready, and an order placed in the browser through the web Service was saved and listed under My orders.

## Not tested, and limits

- No automated browser tests. The UI was checked by hand and with ad-hoc scripts.
- Kubernetes runs on one local kind node only: no Ingress, TLS, autoscaling, NetworkPolicy or backups, a single PostgreSQL replica, and the app is reached with kubectl port-forward. The web container's root filesystem is writable.
- Images are linux/amd64 only and are not yet scanned for vulnerabilities or signed.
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

## Run on Kubernetes (kind)

Requirements: Docker Desktop, kind v0.33.0 and kubectl 1.36. The cluster is a single node running Kubernetes 1.36.4. Everything lives in the `kubeshop` namespace, which enforces the Pod Security Standard `restricted`. The workloads use the published GHCR images, pinned by digest.

```powershell
kind create cluster --config k8s/kind-config.yaml
kubectl apply -f k8s/base/00-namespace.yaml

# The Secret is created from the command line, so nothing secret is stored in Git.
$pg  = python -c "import secrets; print(secrets.token_urlsafe(24))"
$jwt = python -c "import secrets; print(secrets.token_urlsafe(48))"
kubectl create secret generic kubeshop-secrets --namespace kubeshop --from-literal=POSTGRES_PASSWORD=$pg --from-literal=JWT_SECRET=$jwt
Remove-Variable pg, jwt

kubectl apply -f k8s/base/10-configmap.yaml -f k8s/base/20-postgres.yaml
kubectl rollout status statefulset/postgres -n kubeshop --timeout=180s
kubectl apply -f k8s/base/30-migrate-job.yaml
kubectl wait --for=condition=complete job/migrate -n kubeshop --timeout=180s
kubectl apply -f k8s/base/40-api.yaml -f k8s/base/50-web.yaml
kubectl rollout status deployment/api -n kubeshop --timeout=180s
kubectl rollout status deployment/web -n kubeshop --timeout=180s
kubectl port-forward svc/web 8081:80 -n kubeshop
```

Then open http://127.0.0.1:8081. A Job cannot be changed once created, so to run migrations again after an upgrade, delete it first with `kubectl delete job migrate -n kubeshop`. Remove everything with `kind delete cluster --name kubeshop`. `k8s/examples/secret.example.yaml` shows the shape of the Secret and is never applied.

| Part | Kind of object | Replicas |
|---|---|---|
| PostgreSQL | StatefulSet with a 1 Gi volume and two Services (headless and ClusterIP) | 1 |
| Migrations | Job running `alembic upgrade head` | runs once |
| API | Deployment with probes, resource limits and a read-only root filesystem | 2 |
| Web | Deployment of unprivileged nginx | 2 |

After Docker Desktop or the machine restarts, the kind node restarts with it. Pods restart on their own (RESTARTS goes up), PostgreSQL replays its write-ahead log, and data on the volume is kept. kubectl port-forward does not survive a restart and must be started again.
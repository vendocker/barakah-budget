# Environments

|             | Development                        | Staging                                                                     | Production                                             |
| ----------- | ---------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| Runs on     | your machine                       | staging VPS                                                                 | production VPS (separate server)                       |
| Deployed by | `pnpm dev`                         | automatically on every merge to `develop` (or manually for a hotfix branch) | pushing a `vX.Y.Z` tag on `main` + maintainer approval |
| Image tag   | —                                  | `sha-<commit>`                                                              | `vX.Y.Z` (same image, retagged)                        |
| Database    | Docker Postgres, freely reset      | own database, base + demo data, **never real user data**                    | own database, migrations + base data only              |
| Secrets     | `.env` files from `pnpm run setup` | GitHub Environment `staging`                                                | GitHub Environment `production` (required reviewer)    |
| `APP_ENV`   | `development`                      | `staging`                                                                   | `production`                                           |

## Configuration

Both apps validate their environment at startup and refuse to start with a list of every missing or invalid value.

**API** (`apps/api/.env.example`)

| Variable            | Meaning                                                   |
| ------------------- | --------------------------------------------------------- |
| `APP_ENV`           | `development` · `staging` · `production` · `test`         |
| `APP_VERSION`       | Version shown by `/api/health` (servers: the release tag) |
| `PORT`              | API port (default 4000)                                   |
| `DATABASE_URL`      | Postgres connection string                                |
| `DATABASE_URL_TEST` | Separate database for e2e tests (local/CI only)           |
| `CORS_ORIGIN`       | Comma-separated browser origins allowed to call the API   |

**Web** (`apps/web/.env.example`)

| Variable           | Meaning                                                                   |
| ------------------ | ------------------------------------------------------------------------- |
| `APP_ENV`          | as above                                                                  |
| `PORT`             | web port (default 3000)                                                   |
| `API_INTERNAL_URL` | How the Next.js server reaches the API (in Docker: `http://api:4000/api`) |
| `API_PUBLIC_URL`   | How browsers reach the API (servers: `https://<domain>/api`)              |

### Build once, run anywhere

Images contain no environment-specific values. The web app reads `API_PUBLIC_URL` at **request time** and hands it to the browser through `window.__BARAKAH_CONFIG__` (`apps/web/src/config/`). Never use `NEXT_PUBLIC_*` for values that differ per environment — they are frozen into the build and would break promoting the staging image to production.

## Servers

Staging and production each run the [self-host stack](self-hosting.md) plus `deploy/compose.server.yml` (log rotation, backups) in `/opt/barakah`. The server `.env` is written by every deploy from the GitHub Environment secret `*_ENV_FILE` (readable only by the `deploy` user, `umask 077`). See [runbooks/provision-server.md](runbooks/provision-server.md) and [runbooks/github-settings.md](runbooks/github-settings.md).

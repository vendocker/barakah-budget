# Self-hosting

Run a released version of Barakah Budget on your own server with Docker. No source code or build tools needed.

## Requirements

- A Linux server with Docker Engine and the Compose v2 plugin (1 vCPU / 1 GB RAM is enough to start)
- A domain name pointing at the server (for automatic HTTPS)
- Ports 80 and 443 open

## Install

1. From the [latest release](https://github.com/OWNER/barakah-budget/releases/latest), download `compose.selfhost.yml`, `Caddyfile` and `env.example` into one folder, e.g. `/opt/barakah`.
2. Create your settings:

   ```bash
   cd /opt/barakah
   cp env.example .env
   ```

   Edit `.env`: set `BARAKAH_OWNER`, `BARAKAH_VERSION` (the release, e.g. `v1.4.0`), `BARAKAH_DOMAIN`, and a long random `POSTGRES_PASSWORD` (`openssl rand -hex 32`).

3. Start:

   ```bash
   docker compose -f compose.selfhost.yml up -d
   ```

   The `migrate` service prepares the database and exits; then the API, web app and Caddy start. Caddy fetches a TLS certificate for your domain automatically.

4. Open `https://<your-domain>`. `https://<your-domain>/api/health` shows the running version.

## Upgrade

```bash
cd /opt/barakah
# set BARAKAH_VERSION=v1.5.0 in .env (read that release's notes first)
docker compose -f compose.selfhost.yml pull
docker compose -f compose.selfhost.yml up -d
```

Migrations run automatically before the new API starts. Take a backup first (below).

## Backup

```bash
docker compose -f compose.selfhost.yml exec -T db pg_dump -U barakah barakah | gzip > barakah-$(date +%F).sql.gz
```

Keep copies **off the server**.

## Restore

```bash
docker compose -f compose.selfhost.yml stop web api
gunzip -c barakah-2026-12-18.sql.gz | docker compose -f compose.selfhost.yml exec -T db \
  sh -c 'dropdb -U barakah --force barakah && createdb -U barakah barakah && psql -q -U barakah barakah'
docker compose -f compose.selfhost.yml up -d
```

## Troubleshooting

- `docker compose -f compose.selfhost.yml ps` — `migrate` should show _Exited (0)_.
- `docker compose -f compose.selfhost.yml logs migrate api` — startup errors list exactly which setting is missing.
- Certificate errors: check the domain's DNS points at this server and ports 80/443 are reachable.

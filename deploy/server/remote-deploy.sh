#!/usr/bin/env bash
# Runs ON the server (called by CI over SSH): remote-deploy.sh <image-tag> <staging|production>
# Reads the server .env from stdin. Steps: backup -> pull -> migrate -> (staging: demo seed) -> up -> health check.
set -euo pipefail

TAG="${1:?usage: remote-deploy.sh <image-tag> <staging|production>}"
APP_ENV="${2:?usage: remote-deploy.sh <image-tag> <staging|production>}"
case "$APP_ENV" in staging | production) ;; *) echo "APP_ENV must be staging or production" >&2; exit 2 ;; esac

cd /opt/barakah
umask 077
grep -vE '^(BARAKAH_VERSION|APP_ENV)=' > .env.next || true
printf 'BARAKAH_VERSION=%s\nAPP_ENV=%s\n' "$TAG" "$APP_ENV" >> .env.next
# An empty or incomplete secret must not replace the settings that work (nightly backups use them too).
if ! docker compose --env-file .env.next -f compose.selfhost.yml -f compose.server.yml config --quiet; then
  rm -f .env.next
  echo "The new settings are incomplete; nothing was changed" >&2
  exit 1
fi
PREVIOUS="$(sed -n 's/^BARAKAH_VERSION=//p' .env 2> /dev/null | tail -n 1)"
mv .env.next .env

set -a
# shellcheck disable=SC1091
. ./.env
set +a

compose() { docker compose -f compose.selfhost.yml -f compose.server.yml "$@"; }

echo "==> Database up"
compose up -d --wait db

echo "==> Pre-deploy backup"
BACKUP_LABEL="predeploy-${TAG}" compose run --rm backup

echo "==> Pulling ${TAG}"
compose pull --quiet web api migrate site docs

echo "==> Migrating"
compose run --rm migrate

if [ "$APP_ENV" = "staging" ]; then
  echo "==> Demo seed (staging only)"
  compose run --rm api seed-demo
fi

echo "==> Starting"
compose up -d --remove-orphans
# Compose does not notice a changed Caddyfile. A faulty one is refused and the old one stays in use.
reloaded=no
for _ in 1 2 3 4 5; do
  if compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile; then reloaded=yes; break; fi
  sleep 2
done
[ "$reloaded" = yes ] || { echo "Caddy did not take the new Caddyfile" >&2; exit 1; }

echo "==> Waiting for https://${BARAKAH_DOMAIN}/api/health to report ${TAG}"
for _ in $(seq 1 24); do
  if curl -fsS "https://${BARAKAH_DOMAIN}/api/health" 2>/dev/null | grep "\"version\":\"${TAG}\"" > /dev/null \
    && curl -fsS -o /dev/null "https://${BARAKAH_DOMAIN}/" \
    && curl -fsS -o /dev/null "https://${BARAKAH_SITE_DOMAIN}/" \
    && curl -fsS -o /dev/null "https://${BARAKAH_DOCS_DOMAIN}/"; then
    echo "==> Healthy on ${TAG}"
    # Every deploy brings four images. Keep these and the ones to roll back to.
    docker image ls --format '{{.Repository}}:{{.Tag}}' | grep '/barakah-' \
      | grep -vxE ".*:(${TAG}|${PREVIOUS:-$TAG})" | xargs -r docker image rm > /dev/null || true
    docker image prune -f > /dev/null
    exit 0
  fi
  sleep 5
done

echo "Health check failed for ${TAG}" >&2
compose ps >&2
compose logs --tail 100 api >&2
exit 1

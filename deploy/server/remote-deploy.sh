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

echo "==> Waiting for https://${BARAKAH_DOMAIN}/api/health to report ${TAG}"
for _ in $(seq 1 24); do
  if curl -fsS "https://${BARAKAH_DOMAIN}/api/health" 2>/dev/null | grep -q "\"version\":\"${TAG}\"" \
    && curl -fsS -o /dev/null "https://${BARAKAH_DOMAIN}/" \
    && curl -fsS -o /dev/null "https://${BARAKAH_SITE_DOMAIN}/" \
    && curl -fsS -o /dev/null "https://${BARAKAH_DOCS_DOMAIN}/"; then
    echo "==> Healthy on ${TAG}"
    docker image prune -f > /dev/null
    exit 0
  fi
  sleep 5
done

echo "Health check failed for ${TAG}" >&2
compose ps >&2
compose logs --tail 100 api >&2
exit 1

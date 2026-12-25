#!/usr/bin/env bash
# Nightly Postgres dump, installed by bootstrap.sh into /etc/cron.d/barakah-backup.
# Keeps 14 days of nightly dumps and 30 days of pre-deploy dumps in /opt/barakah/backups.
set -euo pipefail

cd /opt/barakah
if [ ! -f .env ]; then
  echo "$(date -Is) no .env yet (nothing deployed), skipping"
  exit 0
fi

BACKUP_LABEL=nightly docker compose -f compose.selfhost.yml -f compose.server.yml run --rm backup
find backups -name 'nightly-*.sql.gz' -mtime +13 -delete
find backups -name 'predeploy-*.sql.gz' -mtime +29 -delete
echo "$(date -Is) nightly backup done"

# TODO(off-site): copy the newest dump off this server (e.g. an S3-compatible bucket).
# An off-site backup is REQUIRED before the real production launch. See docs/runbooks/restore.md.

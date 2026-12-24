---
title: 'Restore the database from a backup'
---

# Restore the database from a backup

Backups on each server live in `/opt/barakah/backups`:

- `predeploy-<tag>-<time>.sql.gz` — taken before every deploy
- `nightly-<time>.sql.gz` — every night at 03:15, kept 14 days

> An off-site copy is **required before the real production launch**; until then a lost server means lost backups.

## Steps (on the server, as `deploy`)

```bash
cd /opt/barakah
C="docker compose -f compose.selfhost.yml -f compose.server.yml"
ls -lt backups | head                                 # pick the dump

BACKUP_LABEL=before-restore $C run --rm backup        # safety copy of the current state
$C stop web api                                       # stop writes

gunzip -c backups/<file>.sql.gz | $C exec -T db sh -c \
  'dropdb -U barakah --force barakah && createdb -U barakah barakah && psql -q -v ON_ERROR_STOP=1 -U barakah barakah'

$C run --rm migrate                                   # bring the schema up to the running version
$C up -d
curl -fsS "https://$(grep ^BARAKAH_DOMAIN= .env | cut -d= -f2)/api/health"
```

Record what was restored, from which file, and why, in the incident notes.

## Practise

Restore a recent production dump into **a local or throwaway database** at least once per quarter, never into staging with real user data.

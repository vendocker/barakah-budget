---
title: 'Restore the database from a backup'
---

# Restore the database from a backup

Backups on each server live in `/opt/barakah/backups`:

- `predeploy-<tag>-<time>.sql.gz` — taken before every deploy, kept 30 days
- `nightly-<time>.sql.gz` — every night at 03:15, kept 14 days

> An off-site copy is **required before the real production launch**; until then a lost server means lost backups.

## Steps (on the server, as `deploy`)

```bash
cd /opt/barakah
ls -lt backups | head                                 # pick the dump

bash restore.sh backups/<file>.sql.gz                 # checks it, loads it, switches, starts the app
curl -fsS "https://$(grep ^BARAKAH_DOMAIN= .env | cut -d= -f2)/api/health"
```

`restore.sh` replaces the running database only after the whole file was loaded next to it and holds this app's
data. If the app does not start on the restored database, it puts the one from before back. That one is also kept
in `before-restore-<time>.sql.gz`: move it to `backups/`, or delete it once the restore is confirmed.

If `barakah_old` is left behind, follow [When a restore stopped halfway](../self-hosting.md#when-a-restore-stopped-halfway);
on our servers add `-f compose.server.yml` to its commands.

Record what was restored, from which file, and why, in the incident notes.

## Practise

Restore a recent production dump into **a local or throwaway database** at least once per quarter, never into staging with real user data.

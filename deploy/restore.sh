#!/usr/bin/env bash
# Restores the database from a backup made with pg_dump | gzip. Run it in the folder with
# compose.selfhost.yml and .env, on a self-hosted machine or on our servers:
#   bash restore.sh <file>.sql.gz
# The running database is replaced only after the whole backup was loaded next to it, and a copy of
# it is kept in before-restore-<time>.sql.gz.
set -euo pipefail

FILE="${1:?usage: bash restore.sh <file>.sql.gz}"
fail() { echo "Not restored: $*" >&2; exit 1; }

[ -f "$FILE" ] || fail "there is no file $FILE"
gzip -t "$FILE" 2> /dev/null || fail "$FILE is damaged or is not a .gz file"
# pg_dump ends with this line only when it finished.
gunzip -c "$FILE" | tail -n 20 | grep 'PostgreSQL database dump complete' > /dev/null \
  || fail "$FILE is not a complete database backup"
[ -f compose.selfhost.yml ] || fail "run this in the folder with compose.selfhost.yml"

files=(-f compose.selfhost.yml)
[ ! -f compose.server.yml ] || files+=(-f compose.server.yml)
compose() { docker compose "${files[@]}" "$@"; }
db() { compose exec -T db "$@"; }
sql() { db psql -q -v ON_ERROR_STOP=1 -U barakah -d postgres -c "$1"; }

compose up -d --wait db
db dropdb -U barakah --if-exists --force barakah_restore
db createdb -U barakah barakah_restore

echo "==> Loading $FILE next to the running database"
gunzip -c "$FILE" | db psql -q -v ON_ERROR_STOP=1 -U barakah barakah_restore > /dev/null \
  || fail "the backup could not be loaded; the running database was not touched"

echo "==> Stopping the app"
compose stop web api
# From here on, whatever goes wrong, start the app again.
trap 'compose up -d' EXIT

copy="before-restore-$(date +%Y%m%d-%H%M%S).sql.gz"
echo "==> Keeping a copy of the current database in $copy"
(umask 077 && db pg_dump -U barakah barakah | gzip > "$copy.partial")
mv "$copy.partial" "$copy"

echo "==> Switching to the restored database"
db dropdb -U barakah --if-exists --force barakah_old
sql "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'barakah'" > /dev/null
db psql -q -v ON_ERROR_STOP=1 --single-transaction -U barakah -d postgres \
  -c 'ALTER DATABASE barakah RENAME TO barakah_old' \
  -c 'ALTER DATABASE barakah_restore RENAME TO barakah'

echo "==> Starting the app (updates the database to the running version first)"
trap - EXIT
compose up -d
db dropdb -U barakah --force barakah_old
echo "==> Restored from $FILE. The database from before is in $copy."

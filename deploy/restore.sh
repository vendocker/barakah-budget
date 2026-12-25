#!/usr/bin/env bash
# Restores the database from a backup made with pg_dump | gzip. Run it in the folder with
# compose.selfhost.yml and .env, on a self-hosted machine or on our servers:
#   bash restore.sh <file>.sql.gz
# The running database is replaced only after the whole backup was loaded next to it, and comes back
# if the app does not start on the restored one. A copy of it is kept in before-restore-<time>.sql.gz.
set -euo pipefail

FILE="${1:?usage: bash restore.sh <file>.sql.gz}"
fail() { echo "Not restored: $*" >&2; exit 1; }

[ -f "$FILE" ] || fail "there is no file $FILE"
gzip -t "$FILE" 2> /dev/null || fail "$FILE is damaged or is not a .gz file"
# pg_dump ends with this line only when it finished.
gunzip -c "$FILE" | tail -n 20 | grep 'PostgreSQL database dump complete' > /dev/null \
  || fail "$FILE is not a complete database backup"
# Made with --create or --clean: it would leave the database it is loaded into for the running one.
if gunzip -c "$FILE" | grep -E '^((DROP|CREATE|ALTER) DATABASE |\\(c|connect) )' > /dev/null; then
  fail "$FILE names the database to replace; make the backup without --create"
fi
[ -f compose.selfhost.yml ] || fail "run this in the folder with compose.selfhost.yml"

files=(-f compose.selfhost.yml)
[ ! -f compose.server.yml ] || files+=(-f compose.server.yml)
compose() { docker compose "${files[@]}" "$@"; }
db() { compose exec -T db "$@"; }
drop() { db dropdb -U barakah --if-exists --force "$1" 2> /dev/null; }
sql() { db psql -q -tA -v ON_ERROR_STOP=1 -U barakah "$@"; }
swap() { # $1 becomes the database of the app, which becomes $2; both or neither.
  sql -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'barakah'" > /dev/null
  sql -d postgres --single-transaction \
    -c "ALTER DATABASE barakah RENAME TO $2" -c "ALTER DATABASE $1 RENAME TO barakah"
}

HELP="see 'When a restore stopped halfway' in docs/self-hosting.md on GitHub"

compose up -d --wait db
has_old() { [ -n "$(sql -d postgres -c "SELECT 1 FROM pg_database WHERE datname = 'barakah_old'")" ]; }
if has_old; then
  fail "an earlier restore left the database barakah_old behind; $HELP"
fi

stage=loading
finish() {
  local code=$?
  trap - EXIT
  trap '' INT TERM HUP # The app is down: do not stop halfway through bringing it back.
  set +e
  [ "$stage" = finished ] && exit "$code"
  if [ "$stage" = switching ] && has_old; then
    echo "Not restored: putting the database from before back" >&2
    compose stop web api
    if ! swap barakah_old barakah_restore; then
      echo "That failed. Your data is in the database barakah_old and in $copy; $HELP" >&2
      exit 1
    fi
  fi
  drop barakah_restore
  [ "$stage" = loading ] || compose up -d
  exit "$code"
}
trap finish EXIT
trap 'exit 130' INT TERM HUP

drop barakah_restore
db createdb -U barakah barakah_restore
echo "==> Loading $FILE next to the running database"
gunzip -c "$FILE" | sql -d barakah_restore > /dev/null \
  || fail "the backup could not be loaded; the running database was not touched"
# shellcheck disable=SC2016
[ "$(sql -d barakah_restore -c "SELECT to_regclass('public._prisma_migrations') IS NOT NULL AND to_regclass('public.\"user\"') IS NOT NULL")" = t ] \
  || fail "$FILE is not a backup of Barakah Budget; the running database was not touched"

echo "==> Stopping the app"
stage=stopped
compose stop web api

copy="before-restore-$(date +%Y%m%d-%H%M%S).sql.gz"
echo "==> Keeping a copy of the current database in $copy"
(umask 077 && db pg_dump -U barakah barakah | gzip > "$copy.partial")
mv "$copy.partial" "$copy"

echo "==> Switching to the restored database"
stage=switching
swap barakah_restore barakah_old

echo "==> Starting the app (updates the database to the running version first)"
compose up -d --wait --wait-timeout 180 api web
stage=finished
echo "==> Restored from $FILE. The database from before is in $copy."
compose up -d || echo "Not every service started; see: docker compose ps" >&2
drop barakah_old || echo "The database barakah_old could not be removed; $HELP" >&2

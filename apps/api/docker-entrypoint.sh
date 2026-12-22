#!/bin/sh
# serve (default) | migrate (apply migrations + base seed) | seed-demo | any other command
set -eu
case "${1:-serve}" in
  serve)
    exec node --enable-source-maps dist/src/main.js
    ;;
  migrate)
    ./node_modules/.bin/prisma migrate deploy
    exec node dist/prisma/seed/run.js base
    ;;
  seed-demo)
    exec node dist/prisma/seed/run.js demo
    ;;
  *)
    exec "$@"
    ;;
esac

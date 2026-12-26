---
title: 'Recover from a faulty PWA worker'
---

# Recover from a faulty PWA worker

Use this when the deployed service worker is breaking app navigation or caching. The recovery
worker deletes only Barakah PWA caches, leaves push notifications working, and lets app requests go
straight to the network.

## Deploy the recovery worker

Production serves `/sw.js` through a Next.js rewrite to `/_next/static/sw.js`. The build creates that
file at `.next/static/sw.js`; the web image copies it to
`/app/apps/web/.next/static/sw.js`. Editing `public/sw.js` inside a running container does not change
the rewritten worker response.

For the server deployment, copy the ready-to-serve file into the running web container:

```bash
scp docs/runbooks/pwa-worker-rollback.js deploy@<host>:/tmp/barakah-pwa-worker-rollback.js
ssh deploy@<host>
cd /opt/barakah
docker compose -f compose.selfhost.yml -f compose.server.yml cp \
  /tmp/barakah-pwa-worker-rollback.js web:/app/apps/web/.next/static/sw.js
```

For Coolify or another Compose project, use its web service and the same container destination.
Do not copy this file to `public/sw.js`: the production rewrite bypasses that file.

Check the response from outside the server. It must be the rollback worker, and `/sw.js` must still
send `Cache-Control: no-cache`:

```bash
curl -fsSI https://<app-domain>/sw.js
curl -fsS https://<app-domain>/sw.js -o /tmp/barakah-worker-served.js
grep -F "addEventListener('push'" /tmp/barakah-worker-served.js
grep -F "addEventListener('notificationclick'" /tmp/barakah-worker-served.js
! grep -F "addEventListener('fetch'" /tmp/barakah-worker-served.js
```

On a device with a connection, open the app and reload once so the browser checks `/sw.js`. The
worker calls `skipWaiting()` and `clients.claim()`, so it activates without a reload loop. In browser
developer tools, confirm the active worker is scoped to `/` and the served script is `/sw.js`.

## What the recovery worker does

- Deletes cache names beginning `barakah-static-` or `barakah-pages-`; other applications' caches
  remain untouched.
- Has no `fetch` handler, so pages and requests use the network.
- Keeps the current push and notification-click behavior.
- Does not unregister itself, so push subscriptions remain associated with the root worker.

The live-container copy lasts until that container is replaced. Before restarting or redeploying the
web image, fix the worker source/build and generate a corrected image; a normal image deployment
replaces `.next/static/sw.js` with its generated worker. After the corrected image is healthy, load
the app once online and confirm the normal worker is active again.

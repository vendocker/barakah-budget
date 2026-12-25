---
title: 'Roll back a release'
---

# Roll back a release

Rolling back the **app** to the previous version is safe because every migration is expand/contract: the previous version always works with the current schema ([database.md](../database.md)). Database migrations themselves are never reverted.

## Production

1. GitHub → Actions → **Release** → open the run for the **previous** tag (e.g. `v1.3.0`).
2. **Re-run jobs → deploy-production** and approve it (GitHub allows re-runs for 30 days; after that use the fallback below). It redeploys `v1.3.0` through the same steps (backup, migrate — a no-op — up, health check).
3. Confirm `https://<app-domain>/api/health` reports `v1.3.0`, and that the landing and docs hosts respond. The rollback redeploys the matching four images with `Caddyfile.server`.
4. Fix forward: open a hotfix or a normal PR, and release a new version.

Fallback without GitHub Actions (needs the production `.env` content locally):

```bash
ssh deploy@<host> "bash /opt/barakah/remote-deploy.sh v1.3.0 production" < production.env
```

## Staging

Actions → **Deploy staging** → Run workflow with the last good commit or branch.

## If data was damaged

Rolling back the app does not undo data changes. Restore from the `predeploy-<tag>` backup: [restore.md](restore.md).

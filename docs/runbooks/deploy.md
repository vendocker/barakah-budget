---
title: 'Deploys'
---

# Deploys

|          | Staging                                                                    | Production                                                 |
| -------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Trigger  | merge to `develop` (or Actions → Deploy staging → Run workflow with a ref) | push tag `vX.Y.Z` on `main` (`pnpm release:tag`)           |
| Workflow | `.github/workflows/deploy-staging.yml`                                     | `.github/workflows/release.yml`                            |
| Approval | none                                                                       | a maintainer approves the `production` environment         |
| Image    | built by CI: `sha-<commit>`                                                | the staging-tested `sha-<commit>` image, retagged `vX.Y.Z` |

Each deploy copies both Caddyfiles, the compose files and scripts to `/opt/barakah`, then `deploy/server/remote-deploy.sh` on the server. Server deployments run four images (`api`, `web`, `site`, `docs`); self-host releases use only `api` and `web`:

The server needs Docker Compose v2.24.4 or newer for the overlay's `!override` mount.

1. writes `.env` from the environment secret (setting `BARAKAH_VERSION` and `APP_ENV`);
2. starts the database and takes a `predeploy-<tag>` backup;
3. pulls the images and runs `migrate` (migrations + base seed);
4. staging only: loads demo data;
5. starts everything and waits up to 2 minutes for `/api/health`, app, landing site and docs to answer.

## When a deploy fails

| Failure                          | What happened                                                             | Do                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| CI job                           | tests/build failed                                                        | fix on a branch; nothing was deployed                                                                        |
| `Find the images staging tested` | tag not on a develop/hotfix merge commit, tree differs, or images missing | merge correctly (merge commit), let staging deploy, tag again                                                |
| `Migrating`                      | migration error; old app still running                                    | read the step log, fix forward in a new release; restore only if data was damaged ([restore.md](restore.md)) |
| Health check                     | new containers didn't become healthy                                      | read the printed `api` logs; [roll back](rollback.md) if needed                                              |

On the server: `cd /opt/barakah && docker compose -f compose.selfhost.yml -f compose.server.yml ps` / `logs api`.

---
title: 'GitHub repository settings'
---

# GitHub repository settings

The pipelines assume these settings. Configure them once (Settings → …). They are free for public repositories.

## Branches and tags (Settings → Rules → Rulesets)

| Ruleset        | Target                                     | Rules                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `develop`      | branch `develop` (also the default branch) | Require PR · Allowed merge method: **squash** · Required checks: `Lint, typecheck, unit tests, build`, `API e2e (full suite)`, `Prisma migration drift`, `Shell scripts and workflows`, `Conventional PR title`, `Design rules`, `Docker images` · Branch must be up to date before merging · No approval needed: authors merge their own PR once CI is green · Block force pushes and deletion |
| `main`         | branch `main`                              | Require PR · Allowed merge method: **merge commit** · Same required checks + `PRs to main come from develop or hotfix/*` · Block force pushes and deletion                                                                                                                                                                                                                                      |
| `release tags` | tags `v*`                                  | Restrict creation, update and deletion to maintainers                                                                                                                                                                                                                                                                                                                                           |

Settings → General → Pull Requests: allow squash and merge commits, disable rebase merging, enable "Automatically delete head branches".

## Environments (Settings → Environments)

| Environment  | Protection                                                   | Secrets                                                                                  | Variables           |
| ------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------- |
| `staging`    | Deployment branches: `develop`, `hotfix/*`                   | `STAGING_HOST`, `STAGING_SSH_KEY`, `STAGING_KNOWN_HOSTS`, `STAGING_ENV_FILE`             | `STAGING_DOMAIN`    |
| `production` | **Required reviewers** (maintainers) · Deployment tags: `v*` | `PRODUCTION_HOST`, `PRODUCTION_SSH_KEY`, `PRODUCTION_KNOWN_HOSTS`, `PRODUCTION_ENV_FILE` | `PRODUCTION_DOMAIN` |

- `*_SSH_KEY`: private key of the server's `deploy` user (create a dedicated key pair per server).
- `*_KNOWN_HOSTS`: output of `ssh-keyscan -t ed25519 <host>`, verified against the server's real fingerprint.
- `*_ENV_FILE`: the full server `.env` (see `deploy/.env.example`); `BARAKAH_VERSION` and `APP_ENV` are set by each deploy. `SMTP_URL` is required: without it the stack does not start. Put values with spaces or `<` in double quotes, because the deploy script loads the file in a shell. For staging set `REMINDERS_ENABLED=false`: its data can hold real people's addresses.

## Packages

After the first image push: the repository's **Packages** → `barakah-api`, `barakah-web`, `barakah-site` and `barakah-docs` → Package settings → **Change visibility → Public**, so self-hosters and servers can pull without logging in.

## Security

- Settings → Code security: enable **Private vulnerability reporting**, Dependabot alerts and security updates, secret scanning and push protection.
- Settings → Actions → General: "Require approval for all outside collaborators" for fork PR workflows; workflow permissions **read-only** by default.

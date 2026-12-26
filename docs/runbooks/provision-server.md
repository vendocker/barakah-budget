---
title: 'Provision a server'
---

# Provision a server

For a fresh **Ubuntu 24.04 LTS** VPS, amd64 or arm64 (staging or production — use separate servers).

1. Point the environment's three domains at the server's IP: the app (`BARAKAH_DOMAIN`, e.g. `app.staging.example.com`), the landing page (`BARAKAH_SITE_DOMAIN`) and the documentation (`BARAKAH_DOCS_DOMAIN`). The deploy checks all three.
2. Create a deploy key pair on your machine (no passphrase; it goes into GitHub secrets):

   ```bash
   ssh-keygen -t ed25519 -f barakah-staging-deploy -C barakah-staging-deploy -N ""
   ```

3. Bootstrap the server as root (idempotent; safe to rerun):

   ```bash
   ssh root@<host> 'bash -s' -- "$(cat barakah-staging-deploy.pub)" < deploy/server/bootstrap.sh
   ```

   It installs Docker + Compose, creates the `deploy` user with your key, opens only ports 22/80/443, enables automatic security updates, creates `/opt/barakah` (+ `backups/`) and installs the nightly backup cron (03:15, 14 days).

4. Record the host key: `ssh-keyscan -t ed25519 <host>` — compare the fingerprint with the one your provider shows.
5. Fill in the GitHub Environment (see [github-settings.md](github-settings.md)): host, private key, known-hosts line, `*_ENV_FILE` (from `deploy/.env.example`, with the three domains, a strong `POSTGRES_PASSWORD` and an `SMTP_URL` for the sign-in mails), and the domain variable. For staging set `REMINDERS_ENABLED=false`: its data can hold real people's addresses.
6. Deploy: staging → Actions → **Deploy staging** → Run workflow (`develop`); production → push a release tag.
7. Check `https://<domain>/api/health` shows the expected version.

Notes:

- Members of the `docker` group are effectively root on the host: keep the `deploy` key only in GitHub secrets.
- Delete the local private key after storing it in GitHub.
- **Before the real production launch**, add an off-site backup copy (see the TODO in `deploy/server/backup-cron.sh`).

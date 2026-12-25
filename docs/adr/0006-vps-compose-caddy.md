---
title: '0006 — VPS + Docker Compose + Caddy'
---

# 0006 — VPS + Docker Compose + Caddy

**Status:** Accepted (2026-12-18)

**Context.** Staging and production need cheap, simple hosting; self-hosters need a one-command install.

**Decision.** Separate Ubuntu 24.04 VPSs for staging and production, each running the same `compose.selfhost.yml` that self-hosters use, plus `compose.server.yml` for backups and log rotation. Caddy provides automatic TLS. `deploy/server/bootstrap.sh` prepares a host.

**Alternatives.** Managed PaaS (Railway/Render/Fly) — no servers to run, higher cost at scale, differs from self-hosting. AWS/GCP/Azure — most capable, most effort.

**Consequences.** Every release exercises the self-host path. The team owns patching (automatic security updates), backups and the off-site copy (required before production launch).

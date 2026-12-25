---
title: 'Separate site, app and docs'
---

# ADR 0010: Separate site, app and docs

## Status

Accepted

## Context

The landing site, authenticated product and developer documentation have different audiences and deployment needs. Self-hosting must remain a single-domain product install, and the app session cookie must remain host-only. Published documentation must continue to use the existing `docs/` files without exposing internal `docs/superpowers/` plans.

## Decision

Run three Next.js applications: `apps/site` on the public site host, `apps/web` on the app host, and `apps/docs` on the docs host. The app host routes `/api/*` to the API and all other paths to the product. Server Compose runs all four images behind Caddy. Self-host Compose continues to run only web and API on one domain. Language preference may use a configured parent cookie domain; authentication cookies remain host-only.

## Alternatives

- **One app with host-based routing:** rejected because marketing pages would ship in self-host installs and host-dependent routing adds redirect and link complexity.
- **Docs inside the product app:** rejected because Fumadocs styles would mix with product styles and docs would ship in every self-host install.

## Consequences

CI builds and verifies four images, releases promote all four without rebuilding, and server deploys check the site, app/API and docs hosts. Self-host release assets and its one-domain setup remain unchanged. The docs app reads the repository's published Markdown, with internal plans excluded.

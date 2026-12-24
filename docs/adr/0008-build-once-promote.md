---
title: '0008 — Build images once, promote by tag'
---

# 0008 — Build images once, promote by tag

**Status:** Accepted (2026-12-18)

**Context.** Staging and production must run the same build.

**Decision.** CI builds `sha-<commit>` images for `develop` pushes and same-repo `hotfix/*` PRs. A release tag must point at the merge commit into `main` whose merged branch head has the same tree; the release retags that head's images as `vX.Y.Z`/`latest` (`docker buildx imagetools create`) and **never rebuilds**. If no tested images exist, the release fails. The running version comes from `APP_VERSION` set at deploy time.

**Alternatives.** Rebuild on tag — simpler, but ships an untested build.

**Consequences.** Releases are fast and exactly what staging ran; images must hold no environment values (see [0004](0004-nextjs-web-runtime-config.md)).

# Contributing

Thank you for helping build Barakah Budget.

1. Set up your machine: [docs/getting-started.md](docs/getting-started.md).
2. Follow the branch → checks → PR → release flow in [docs/workflow.md](docs/workflow.md).
3. Read the [Islamic Principles & Content Policy](docs/islamic-principles.md) before touching tags, religious content, payments, pricing or user data.

Short version:

- Branch from an up-to-date `develop` (`feat/…`, `fix/…`, `chore/…`), ideally in a worktree.
- Before opening a PR: `pnpm lint`, `pnpm typecheck`, `pnpm test:changed`, `pnpm test:e2e:changed`, `pnpm check:design`, and check the change in the app.
- PR titles use conventional commits (`feat: add budget export`); PRs are squash-merged into `develop`.
- Screens follow the approved design only: [docs/design-rules.md](docs/design-rules.md).
- Update `docs/` in the same PR when behaviour, setup or operations change.

Security issues: never open a public issue — see [SECURITY.md](SECURITY.md).

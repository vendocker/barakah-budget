# Barakah Budget: notes for AI agents

- **New teammate?** If someone asks how to start, how to set up, or what to work on, read
  [ONBOARDING.md](ONBOARDING.md) and follow it step by step.
- **Implementing a plan?** Read `docs/superpowers/plans/app-parity/README.md` first (its Global
  Constraints apply to every plan), then the plan you were given. The team's rules are in
  `docs/team-guide.md`.
- Reply in the language the person writes in (often Bangla); code, commands and file names stay in
  English.
- Setup is `pnpm run setup` (not `pnpm setup`). Checks before a pull request: `pnpm lint`,
  `pnpm typecheck`, `pnpm test:changed`, `pnpm test:e2e:changed`.
- Next.js in `apps/web` is newer than your training data: read `apps/web/AGENTS.md`.
- Work economically: read only the files the task names (and what they import), run the test
  command each step gives, run the full checks once before the pull request, keep replies short.
- Never push to `develop` or `main` directly, merge your own pull request, commit `.env` files or
  secrets, or weaken a test to make it pass.

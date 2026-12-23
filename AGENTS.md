# Barakah Budget: notes for AI agents

- **New teammate?** If someone asks how to start, how to set up, or what to work on, read
  [ONBOARDING.md](ONBOARDING.md) and follow it step by step.
- **Implementing a plan?** Read `docs/superpowers/plans/app-parity/README.md` first (its Global
  Constraints apply to every plan), then the plan you were given. The team's rules are in
  `docs/team-guide.md`.
- Reply in the language the person writes in (often Bangla); code, commands and file names stay in
  English.
- Setup is `pnpm run setup` (not `pnpm setup`). Checks before a pull request: `pnpm lint`,
  `pnpm typecheck`, `pnpm test:changed`, `pnpm test:e2e:changed`, `pnpm check:design`.
- Next.js in `apps/web` is newer than your training data: read `apps/web/AGENTS.md`.
- Work economically: read only the files the task names (and what they import), run the test
  command each step gives, run the full checks once before the pull request, keep replies short.
- **Design is fixed.** Build screens exactly as in `docs/superpowers/design/mobile-ui/`; never invent a
  look, colour, font or icon set. Read `docs/design-rules.md` before touching a screen.
- **Review and merge your own work.** Review the pull request (superpowers code review in Claude
  Code), fix what it finds, wait until every CI check is green, then squash-merge into `develop`.
  Nobody else has to approve. Never merge while a check is red or still running.
- **Three people work at the same time.** The table in `docs/superpowers/plans/app-parity/README.md`
  says who does which plan and what it starts and merges after. If the plans under "Start after" are
  merged, start; do not wait for lower numbers.
- **Before merging, in this order:** (1) the plans under "Merge after" must be merged: if one is not,
  finish what you can, then wait and tell the person; (2) bring the branch up to date with
  `origin/develop`, resolve conflicts without dropping the other person's work, push, and let CI run
  again.
- **After merging:** close the plan's issue (`gh issue close <n>`; GitHub does not do it for merges
  into `develop`), then watch the run on `develop` (`gh run list --branch develop`). If it is red
  because of your merge, fix it in a new pull request before starting anything else.
- Never push to `develop` or `main` directly, merge into `main` (the owner releases), commit `.env`
  files or secrets, or weaken a test or a check to make it pass.

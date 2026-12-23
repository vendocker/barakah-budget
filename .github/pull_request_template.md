## What and why

<!-- What does this change, and why? Link the issue if there is one. -->

## Checks run locally

- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test:changed`
- [ ] `pnpm test:e2e:changed` (new or modified backend e2e specs only)
- [ ] `pnpm check:design`
- [ ] Reviewed my own change (superpowers code review) and fixed what it found
- [ ] Verified manually in the app (`pnpm dev` or staging): <!-- what you checked -->
- [ ] Docs updated (or not needed)

## Screens (only if this PR changes how a screen looks)

- [ ] Compared at 390×844 with its file in `docs/superpowers/design/mobile-ui/`: <!-- which file -->
- [ ] Screenshots, design | built: <!-- side by side -->

## Database (only if this PR has a migration)

- [ ] The previous app version still works against the new schema (expand/contract, see `docs/database.md`)
- [ ] No destructive change (rename/drop/type change) in the same release as the code that stops using it

## Islamic principles (only if this touches tags, religious content, payments, pricing or user data)

- [ ] Follows `docs/islamic-principles.md`, section: <!-- e.g. 3. Payment and pricing transparency -->

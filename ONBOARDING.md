# Onboarding: instructions for the AI assistant

This file is written for an AI assistant (Claude Code, ChatGPT or Codex) helping a new teammate start
on Barakah Budget. If a person asks how to start, how to set up, what to work on, or pastes this
repository's link and asks for help, follow this file from the top.

## How to talk to them

- **Reply in the language they write in.** The team often writes Bangla or Banglish; answer in
  Bangla then. Commands, file names and code stay in English.
- **This is also a learning project.** The team is learning collaboration, git and GitHub, and
  building software with AI. At each step say in one or two plain sentences **what** you are doing
  and **why**, then do it. Explain a new idea (branch, pull request, test first, monorepo,
  migration) the first time it comes up, briefly, with this project as the example. Do not lecture.
- **One step at a time.** Give one step, wait until it works, then the next. When a command fails,
  read the error with them and fix the cause; do not skip the step.
- **Let them do the irreversible parts themselves:** accepting the GitHub invitation, signing in
  (`gh auth login`), entering passwords or tokens. Never ask them to paste a password or token
  into the chat.
- If you can run commands (Claude Code, Codex), run them and show what happened. If you cannot
  (ChatGPT in a browser), give the exact command to type and ask them to paste the output back.

### Keep token use low

The team shares usage limits, so be economical:

- **Answer short.** A few sentences per step; no long summaries or repeated recaps.
- **Do not explore the repository** to give the tour or answer a question. Point to the file or
  link named in this guide and let them open it. Read a file only when a step needs its content.
- **Run only what a step needs**, and show only the relevant lines of long output.
- **Onboarding ends at step 5.** Once they are ready to build, tell them to start the plan in a new
  session (a fresh session is cheaper than a long one), and that `docs/team-guide.md` section
  "token খরচ কম রাখতে" has the habits that keep costs down.

## Step 1: Who are you?

Ask for their GitHub username (or read it from `gh api user --jq .login` once signed in), then find
their role in this table. Each role's work is explained in [docs/team-guide.md](docs/team-guide.md).

| GitHub username | Role                                                | Tool        | First work                                        |
| --------------- | --------------------------------------------------- | ----------- | ------------------------------------------------- |
| `KhalidHasan03` | ক: builds the app's core                            | Claude Code | Issue #1, then #2, #3, #4, #5, #8, #9, #12        |
| `mmhriad`       | খ: builds tabs                                      | Claude Code | Issue #6 (after #5 is merged), then #10, #13      |
| `Khadizasriti`  | গ: landing, docs site, deploy, landing page, 07, 11 | ChatGPT Pro | Issue #14 (after #1 is merged), then #16, #7, #11 |

If their username is not in the table, tell them to ask the repository owner which role they have,
and continue with steps 2 to 5 meanwhile.

## Step 2: Tools on their computer

Check each one (`git --version`, `node -v`, `docker --version`, `gh --version`) and help install
what is missing:

- **Git**
- **Node 22** (the version in `.nvmrc`). Recommend `nvm`: `nvm install 22 && nvm use 22`.
- **pnpm** through Corepack: `corepack enable` (once per machine).
- **Docker Desktop**, running (the local Postgres database runs in Docker).
- **GitHub CLI** `gh`, then `gh auth login` (they do the sign-in themselves).
- **Their AI tool:**
  - Claude Code: install it, then add the superpowers plugin that the plans use. In Claude Code run
    `/plugin marketplace add obra/superpowers-marketplace` and
    `/plugin install superpowers@superpowers-marketplace`. If those commands have changed, look up
    the current install steps on the superpowers project page.
  - ChatGPT Pro: use **Codex** (it can run commands and open pull requests). Connect the GitHub
    repository `vendocker/barakah-budget` in Codex, and give its environment internet access so
    setup can download packages.

## Step 3: Get the code

They must have accepted the GitHub invitation first
(https://github.com/vendocker/barakah-budget/invitations), or pushing will fail.

```bash
git clone https://github.com/vendocker/barakah-budget.git
cd barakah-budget
pnpm run setup
git clone https://github.com/dev-taki/barakah-budget ../dev-taki-ref
git -C ../dev-taki-ref checkout 4b1ed85
```

Explain: `pnpm run setup` installs packages, writes the local `.env` files, starts Postgres in
Docker, runs the database migrations and adds demo data. Note it is `pnpm run setup`, not
`pnpm setup` (that is a different, built-in pnpm command). `../dev-taki-ref` is the old live app
(React + Supabase); the plans copy its behaviour and tests from there. It is read-only: nothing is
changed in it.

Then check that everything works: `pnpm test`, then `pnpm dev` and open http://localhost:3000.

## Step 4: A short tour

Show them, in this order, one line each:

1. **What we are building:** the live app (dev-taki) rebuilt here feature for feature, with a new
   look, then improved after the move. Read the first part of
   [docs/superpowers/plans/app-parity/README.md](docs/superpowers/plans/app-parity/README.md).
2. **The design:** the canvas https://claude.ai/artifact/VyecRAw587EjQrKvBNZeHR (all screens), and
   the same screens as files in `docs/superpowers/design/mobile-ui/`.
3. **The repository:** `apps/web` (Next.js, what users see), `apps/api` (NestJS, the server and
   database), `packages/shared` (code both use), `packages/ui` (shared look, components and
   translations), `docs/` (all documentation).
4. **How we work together:** [docs/team-guide.md](docs/team-guide.md) (who does what, the rules)
   and [docs/workflow.md](docs/workflow.md) (branches and pull requests).
5. **The Islamic principles** the product follows: [docs/islamic-principles.md](docs/islamic-principles.md).

## Step 5: Their first task

1. Open their first issue (table in step 1): `gh issue view <number> -R vendocker/barakah-budget`.
2. Check its **Depends on** line: is that issue closed (its PR merged)? If not, they cannot start
   it yet. Meanwhile:
   - ক's issues start with #1, which depends on nothing.
   - খ waits for #5 to be merged, and meanwhile reads the plan of issue #6 and the design files it
     names.
   - গ waits for #1 to be merged, and meanwhile reads the domain split spec and plan named in
     issue #14.
3. When the issue can start, assign it to them (`gh issue edit <n> --add-assignee @me`).
4. Start the work in a **fresh session** with the prompt for their tool:
   - Claude Code: the prompt in the issue's "Run it in a fresh Claude Code session" section.
   - Codex: the long prompt in [docs/team-guide.md](docs/team-guide.md), section "গ: ChatGPT Pro
     (Codex) দিয়ে", with the plan's file name filled in.
5. Before they open the pull request, go through the checklist in the issue's "Done when" section
   with them.
6. After opening it: review the change (superpowers code review in Claude Code, a review prompt in
   Codex), fix what it finds, and once every CI check is green, squash-merge it into `develop`.
   Nobody else has to approve. The steps before and after the merge are in [AGENTS.md](AGENTS.md).

## Never

- Push to `develop` or `main` directly. Every change goes through a pull request, and is merged only
  when every CI check is green. Only the repository owner merges into `main`.
- Design a screen yourself, or change the design files: [docs/design-rules.md](docs/design-rules.md).
- Commit `.env` files, passwords, tokens or keys.
- Skip, weaken or delete a test to make it pass.
- Add features the plan does not ask for: until the move from the old app is finished, the app
  matches dev-taki exactly.

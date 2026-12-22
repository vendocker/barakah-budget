# Security policy

Users trust Barakah Budget with their financial lives; protecting that data is an amanah (see [docs/islamic-principles.md](docs/islamic-principles.md)).

## Reporting a vulnerability

**Do not open a public issue.** Use GitHub's private vulnerability reporting: the repository's **Security** tab → **Report a vulnerability**. Include steps to reproduce, the affected version (`/api/health` shows it) and impact.

We aim to acknowledge reports within 3 working days and to agree a disclosure date with you.

## Supported versions

Only the latest release receives security fixes. Self-hosters should upgrade promptly (see [docs/self-hosting.md](docs/self-hosting.md)).

## Handling data

- Real user data never goes to staging, logs, issues or analytics.
- Secrets live only in GitHub Environments and the servers' root-only `.env`; only `.env.example` files are committed.
- Do not paste real financial data, passwords or tokens in issues or PRs.

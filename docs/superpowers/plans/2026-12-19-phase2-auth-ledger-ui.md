# Phase 2 (first slice): Auth, Ledger, Basic UI

**Goal:** People can register, sign in and out, and keep a personal budget (accounts, categories, transactions) through a simple Next.js dashboard.

**Scope note:** This is the first slice of Phase 2 (see the foundation spec). Family/shared ledgers beyond the data model, audit trail, Need/Want tagging, bKash/Nagad orders, password reset and email verification come in later slices.

## Decisions

- **Sessions, not JWT.** A random 32-byte token goes to the browser in an `httpOnly`, `SameSite=Lax` cookie (`Secure` on staging/production). The database stores only its SHA-256 hash in a `session` table. Logout deletes the row, so it takes effect immediately; a stolen database dump holds no usable tokens. JWTs can't be revoked without a denylist, which would give back their only advantage.
- **Passwords:** Argon2id via `@node-rs/argon2` (prebuilt binaries, no compiler needed on Windows or Alpine). 8–128 characters. Login runs a dummy verify for unknown emails, so response timing doesn't reveal which emails exist.
- **Secure by default:** a global guard requires a session on every route, and routes opt out with `@Public()` (health, register, login).
- **Validation:** request and response shapes are Zod schemas in `@barakah/shared`, used by the API (through a Zod pipe) and by the web app.
- **Brute force:** `@nestjs/throttler` on register and login (10/min per IP by default, `AUTH_THROTTLE_LIMIT`). Express trusts private and loopback proxies only, so behind Caddy the limit applies to the real client IP.
- **CSRF:** `SameSite=Lax` plus JSON-only bodies. Cross-site forms can't send cookies with a POST or set `application/json` without a CORS preflight. CORS allows credentials only for `CORS_ORIGIN`.
- **Money (step 2):** integer minor units (`BigInt` columns), sent as JSON integers and capped at `Number.MAX_SAFE_INTEGER`. No floats anywhere.
- **Tenancy (step 2):** everything belongs to a `Ledger`; users reach a ledger through `LedgerMember` (role `OWNER` or `MEMBER`). Registering creates a personal ledger. Every query is scoped by membership, and a non-member gets 404.

## Step 1: Auth backend

- Prisma: `User` (email unique and lowercased, name, passwordHash, timestamps) and `Session` (id = token hash, userId, expiresAt, createdAt, userAgent). Migration `auth`.
- `@barakah/shared`: `RegisterRequestSchema`, `LoginRequestSchema`, `AuthUserSchema`.
- API `src/auth/`: password, session token and cookie helpers; `AuthService`; `AuthController` with `POST /api/auth/register` (201 + cookie), `POST /api/auth/login` (200 + cookie, generic 401), `POST /api/auth/logout` (204, idempotent) and `GET /api/auth/me` (200 or 401); global `SessionGuard`, `@Public()` and `@CurrentUser()`. Env: `SESSION_TTL_DAYS` (30), `AUTH_THROTTLE_LIMIT` (10).
- Tests: unit tests for the helpers, pipe and guard. E2e covers register, duplicate email (409), me, logout and revocation, wrong password, case-insensitive email, validation without echoing the password, the raw token never being stored, throttling (429) and health staying public.

## Step 2: Ledger domain

- Prisma: `Ledger`, `LedgerMember`, `Account` (name, type `CASH | BANK | MOBILE_WALLET | CARD`, opening balance; the currency is set per ledger, BDT for personal ledgers, so balances can be added up; currency per account comes later), `Category` (per ledger, copied from `DefaultCategory` when the ledger is created, archivable), and `Transaction` (account, category, `INCOME | EXPENSE`, positive amount, date, note). Account-to-account transfers wait for a later slice.
- API: `GET /api/ledgers` plus CRUD under `/api/ledgers/:ledgerId/{accounts,categories,transactions}`; a membership guard; list endpoints with a date range and cursor pagination; account balances computed in SQL.
- Tests: e2e for CRUD, cross-ledger access (404), validation, and balance arithmetic.

## Step 3: Web UI

- `/register` and `/login` pages, using client-side fetch with `credentials: 'include'` to `API_PUBLIC_URL`.
- `/dashboard` (server component) loads `me`, accounts with balances and recent transactions through `API_INTERNAL_URL`, forwarding the cookie, and redirects to `/login` on 401. Forms to add an account and a transaction. Logout button.
- Middleware redirects signed-out users away from `/dashboard`.
- Tests: unit tests for the API client and form validation.

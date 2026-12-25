#!/usr/bin/env node
// `pnpm run setup` (or `node scripts/setup.mjs`): fresh clone or worktree -> running local system.
// Safe to rerun. Flags: --reset-db (recreate this worktree's databases), --skip-docker.
// Only Node builtins are imported up front: dependencies are not installed yet on first run.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { mergeEnv, parseEnvFile } from './lib/env-files.mjs';
import { log } from './lib/log.mjs';
import { isPortFree, pickPortOffset, portsFor, readClaimedOffsets } from './lib/ports.mjs';
import { resolvePnpm, runPnpm as pnpmRun } from './lib/pnpm.mjs';
import { checkNode, checkPnpm, parseNvmrc } from './lib/preflight.mjs';
import { repoContext } from './lib/repo.mjs';
import { dbNames, otherWorktrees, worktreeSlug } from './lib/worktree.mjs';

const args = new Set(process.argv.slice(2));
const RESET_DB = args.has('--reset-db');
const SKIP_DOCKER = args.has('--skip-docker');

function fail(msg) {
  log.fail(msg);
  process.exit(1);
}

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);

async function main() {
  const ctx = repoContext();
  const at = (p) => path.join(ctx.root, p);
  const pkg = JSON.parse(readFileSync(at('package.json'), 'utf8'));

  // 1. Preflight
  log.step('Checking prerequisites');
  const node = checkNode(process.version, parseNvmrc(readFileSync(at('.nvmrc'), 'utf8')));
  if (!node.ok) fail(node.message);
  log.ok(`Node ${process.version}`);

  const pnpm = resolvePnpm();
  if (!pnpm)
    fail('pnpm is not available. Run `corepack enable` (as administrator on Windows) and rerun.');
  const pnpmCheck = checkPnpm(pnpm.version, pkg.packageManager);
  if (!pnpmCheck.ok) fail(pnpmCheck.message);
  log.ok(`pnpm ${pnpm.version}${pnpm.onPath ? '' : ' (via corepack)'}`);
  if (!pnpm.onPath) {
    log.warn(
      '`pnpm` is not on PATH, so `pnpm dev` will not work yet. Run `corepack enable` as administrator.',
    );
  }
  const runPnpm = (pnpmArgs, opts = {}) => pnpmRun(pnpm, pnpmArgs, { cwd: ctx.root, ...opts });

  if (!SKIP_DOCKER) {
    const { dockerProblem } = await import('./lib/docker.mjs');
    const problem = dockerProblem();
    if (problem) fail(problem);
    log.ok('Docker + Compose v2');
  }

  // 2. Install
  log.step('Installing dependencies');
  runPnpm(['install', '--frozen-lockfile']);

  // 3. Worktree identity: database names and ports
  log.step('Resolving this checkout');
  const slug = worktreeSlug(ctx.root, ctx.mainRoot);
  const isMain = slug === 'main';
  const apiEnvPath = at('apps/api/.env');
  const webEnvPath = at('apps/web/.env.local');
  const siteEnvPath = at('apps/site/.env.local');
  const docsEnvPath = at('apps/docs/.env.local');
  const ownPort = Number(parseEnvFile(read(apiEnvPath) ?? '').get('PORT'));
  let offset = 0;
  if (!isMain) {
    if (Number.isInteger(ownPort) && ownPort > 4000) offset = (ownPort - 4000) / 10;
    else {
      const others = otherWorktrees(ctx.worktrees, ctx.root);
      offset = await pickPortOffset(readClaimedOffsets(others), isPortFree);
    }
  }
  const ports = portsFor(offset);
  const names = dbNames(slug);
  log.ok(
    `${isMain ? 'main checkout' : `worktree "${slug}"`} · web :${ports.web} · site :${ports.site} · docs :${ports.docs} · api :${ports.api}`,
  );

  // 4. Env files (existing values are never changed)
  log.step('Writing env files');
  const dbUrl = (db) => `postgresql://barakah:barakah@localhost:5432/${db}`;
  const files = [
    {
      target: apiEnvPath,
      example: at('apps/api/.env.example'),
      overrides: {
        PORT: String(ports.api),
        DATABASE_URL: dbUrl(names.dev),
        DATABASE_URL_TEST: dbUrl(names.test),
        CORS_ORIGIN: `http://localhost:${ports.web}`,
        APP_URL: `http://localhost:${ports.web}`,
        API_PUBLIC_URL: `http://localhost:${ports.api}/api`,
      },
    },
    {
      target: webEnvPath,
      example: at('apps/web/.env.example'),
      overrides: {
        PORT: String(ports.web),
        API_INTERNAL_URL: `http://localhost:${ports.api}/api`,
        API_PUBLIC_URL: `http://localhost:${ports.api}/api`,
      },
    },
    {
      target: siteEnvPath,
      example: at('apps/site/.env.example'),
      overrides: {
        PORT: String(ports.site),
        API_INTERNAL_URL: `http://localhost:${ports.api}/api`,
        APP_URL: `http://localhost:${ports.web}`,
        SITE_URL: `http://localhost:${ports.site}`,
        DOCS_URL: `http://localhost:${ports.docs}`,
      },
    },
    {
      target: docsEnvPath,
      example: at('apps/docs/.env.example'),
      overrides: {
        PORT: String(ports.docs),
        SITE_URL: `http://localhost:${ports.site}`,
        APP_URL: `http://localhost:${ports.web}`,
      },
    },
  ];
  for (const f of files) {
    const before = read(f.target);
    const { text, addedKeys } = mergeEnv(before, readFileSync(f.example, 'utf8'), f.overrides);
    const rel = path.relative(ctx.root, f.target);
    if (before === null) log.ok(`created ${rel}`);
    else if (addedKeys.length) log.ok(`${rel}: added ${addedKeys.join(', ')}`);
    else log.info(`${rel} unchanged`);
    if (text !== before) writeFileSync(f.target, text);
  }

  // 5. Infra
  if (!SKIP_DOCKER) {
    log.step('Starting local infrastructure (Postgres, Mailpit)');
    const { devInfraUp } = await import('./lib/docker.mjs');
    devInfraUp(ctx.root);
  }

  // 6. Databases
  log.step('Preparing databases');
  const apiEnv = parseEnvFile(readFileSync(apiEnvPath, 'utf8'));
  const devUrl = apiEnv.get('DATABASE_URL');
  const testUrl = apiEnv.get('DATABASE_URL_TEST');
  if (!devUrl || !testUrl) fail('apps/api/.env needs DATABASE_URL and DATABASE_URL_TEST.');
  const { adminUrlFrom, databaseNameFrom, dropDatabases, ensureDatabases } =
    await import('./lib/db.mjs');
  const wanted = [databaseNameFrom(devUrl), databaseNameFrom(testUrl)];
  if (RESET_DB) {
    await dropDatabases(adminUrlFrom(devUrl), wanted);
    log.ok(`dropped ${wanted.join(', ')}`);
  }
  const created = await ensureDatabases(adminUrlFrom(devUrl), wanted);
  log.ok(created.length ? `created ${created.join(', ')}` : 'databases already exist');

  runPnpm(['--filter', '@barakah/shared', 'build']);
  runPnpm(['--filter', '@barakah/api', 'db:deploy'], { env: { DATABASE_URL: devUrl } });
  runPnpm(['--filter', '@barakah/api', 'db:deploy'], { env: { DATABASE_URL: testUrl } });
  runPnpm(['--filter', '@barakah/api', 'db:seed'], { env: { DATABASE_URL: devUrl } });
  log.ok('migrations applied, base + demo data loaded');

  // 7. Summary
  log.step('Ready');
  log.ok(`Web  http://localhost:${ports.web}`);
  log.ok(`Site http://localhost:${ports.site}`);
  log.ok(`Docs http://localhost:${ports.docs}`);
  log.ok(`API  http://localhost:${ports.api}/api/health`);
  log.ok(`DBs  ${wanted.join(', ')}`);
  log.ok('Mail http://localhost:8025 (Mailpit)');
  console.log(
    `\n  next: ${pnpm.onPath ? 'pnpm dev' : 'corepack enable (as admin), then pnpm dev'}\n`,
  );
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));

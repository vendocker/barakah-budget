import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const buildScript = path.join(webDir, 'scripts/build-sw.mjs');
const sourceWorker = path.join(webDir, 'public/sw.js');
const sourceStrategy = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sw-strategy.ts');
const fixtures: string[] = [];

function generatedWorker(root: string) {
  return path.join(root, '.next/static/sw.js');
}

async function fixture(buildId?: string) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'barakah-sw-build-'));
  fixtures.push(root);
  await mkdir(path.join(root, '.next'), { recursive: true });
  await mkdir(path.join(root, 'public'), { recursive: true });
  await mkdir(path.join(root, 'src/lib'), { recursive: true });
  await writeFile(path.join(root, 'public/sw.js'), await readFile(sourceWorker));
  await writeFile(path.join(root, 'src/lib/sw-strategy.ts'), await readFile(sourceStrategy));
  await writeFile(
    path.join(root, '.next/build-manifest.json'),
    JSON.stringify({ pages: { '/': ['static/chunks/app.js', '/_next/static/chunks/main.js'] } }),
  );
  await writeFile(
    path.join(root, '.next/app-build-manifest.json'),
    JSON.stringify({
      pages: { '/offline/page': ['static/chunks/offline.js', '/_next/static/css/app.css'] },
    }),
  );
  for (const asset of [
    '.next/static/chunks/app.js',
    '.next/static/chunks/main.js',
    '.next/static/chunks/offline.js',
    '.next/static/css/app.css',
  ]) {
    await mkdir(path.dirname(path.join(root, asset)), { recursive: true });
    await writeFile(path.join(root, asset), 'fixture build asset');
  }
  if (buildId !== undefined) await writeFile(path.join(root, '.next/BUILD_ID'), buildId);
  return root;
}

function generate(root: string) {
  return spawnSync(process.execPath, [buildScript, '--web-root', root], { encoding: 'utf8' });
}

afterEach(async () => {
  await Promise.all(fixtures.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('build-sw', () => {
  it('injects the Next build ID into the exact build-specific cache names', async () => {
    const root = await fixture('next-build-123');
    const original = await readFile(path.join(root, 'public/sw.js'));
    const result = generate(root);
    const worker = await readFile(generatedWorker(root), 'utf8');

    expect(result.status, result.stderr).toBe(0);
    expect(await readFile(path.join(root, 'public/sw.js'))).toEqual(original);
    expect(worker).toContain('const BUILD_ID = "next-build-123";');
    expect(worker).toContain('const STATIC_CACHE = "barakah-static-next-build-123";');
    expect(worker).toContain('const PAGES_CACHE = "barakah-pages-next-build-123";');
  });

  it('produces different cache names for different Next build IDs', async () => {
    const root = await fixture('build-one');
    expect(generate(root).status).toBe(0);
    const first = await readFile(generatedWorker(root), 'utf8');

    await writeFile(path.join(root, '.next/BUILD_ID'), 'build-two');
    expect(generate(root).status).toBe(0);
    const second = await readFile(generatedWorker(root), 'utf8');

    expect(first).toContain('barakah-static-build-one');
    expect(first).toContain('barakah-pages-build-one');
    expect(second).toContain('barakah-static-build-two');
    expect(second).toContain('barakah-pages-build-two');
  });

  it('inlines the transpiled strategyFor source as its single source of truth', async () => {
    const root = await fixture('strategy-build');
    const result = generate(root);
    const worker = await readFile(generatedWorker(root), 'utf8');
    const strategy = await readFile(sourceStrategy, 'utf8');
    const compiled = ts
      .transpileModule(strategy, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      })
      .outputText.replace(/^export\s+/gm, '');

    expect(result.status, result.stderr).toBe(0);
    expect(worker).toContain(compiled.trim());
    expect(worker).toContain('function strategyFor(req, appOrigin)');
  });

  it('precaches the offline shell and build assets from both Next manifests', async () => {
    const root = await fixture('precache-build');
    expect(generate(root).status).toBe(0);
    const worker = await readFile(generatedWorker(root), 'utf8');

    expect(worker).toContain(
      'const PRECACHE_URLS = ["/_next/static/chunks/app.js","/_next/static/chunks/main.js","/_next/static/chunks/offline.js","/_next/static/css/app.css","/offline"];',
    );
    expect(worker).not.toContain('"/_next/static/sw.js"');
  });

  it('fails when a manifest precache URL has no matching .next/static asset', async () => {
    const root = await fixture('missing-precache-asset');
    await rm(path.join(root, '.next/static/chunks/offline.js'));
    const result = generate(root);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(
      'Next.js precache asset is missing: /_next/static/chunks/offline.js',
    );
  });

  it('preserves the existing push and notification click handlers', async () => {
    const root = await fixture('push-build');
    const original = await readFile(path.join(root, 'public/sw.js'), 'utf8');
    const result = generate(root);
    const generated = await readFile(generatedWorker(root), 'utf8');

    expect(result.status, result.stderr).toBe(0);
    expect(generated).toContain("self.addEventListener('push'");
    expect(generated).toContain("self.addEventListener('notificationclick'");
    expect(generated).toContain('self.registration.showNotification');
    expect(generated).toContain('self.clients.openWindow(url)');
    const pushSource = original
      .replace(
        /\/\* PWA_PRODUCTION_RUNTIME_BEGIN\r?\n[\s\S]*?\r?\nPWA_PRODUCTION_RUNTIME_END \*\//,
        '',
      )
      .trim();
    expect(generated.slice(0, generated.indexOf('const BUILD_ID')).trim()).toBe(pushSource);
  });

  it('adds the production lifecycle and fetch runtime only to the generated worker', async () => {
    const root = await fixture('runtime-build');
    const original = await readFile(path.join(root, 'public/sw.js'), 'utf8');
    expect(generate(root).status).toBe(0);
    const generated = await readFile(generatedWorker(root), 'utf8');

    expect(generated).toContain("self.addEventListener('install'");
    expect(generated).toContain("self.addEventListener('activate'");
    expect(generated).toContain("self.addEventListener('fetch'");
    expect(generated).not.toContain('PWA_PRODUCTION_RUNTIME_BEGIN');
    expect(await readFile(path.join(root, 'public/sw.js'), 'utf8')).toBe(original);
  });

  it('is deterministic for repeated generation and handles a missing output directory', async () => {
    const root = await fixture('repeatable-build');
    const original = await readFile(path.join(root, 'public/sw.js'));
    expect(generate(root).status).toBe(0);
    const first = await readFile(generatedWorker(root), 'utf8');
    expect(generate(root).status).toBe(0);
    const second = await readFile(generatedWorker(root), 'utf8');

    expect(second).toBe(first);
    expect(second.match(/function strategyFor\(/g)).toHaveLength(1);
    expect(await readFile(path.join(root, 'public/sw.js'))).toEqual(original);
    expect((await stat(path.dirname(generatedWorker(root)))).isDirectory()).toBe(true);
  });

  it('fails clearly when the Next build ID is missing or empty', async () => {
    const root = await fixture();
    const original = await readFile(path.join(root, 'public/sw.js'));
    const result = generate(root);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('.next/BUILD_ID');
    expect(result.stderr).toContain('build ID');
    expect(await readFile(path.join(root, 'public/sw.js'))).toEqual(original);

    await writeFile(path.join(root, '.next/BUILD_ID'), '  \n');
    expect(generate(root).stderr).toContain('empty');
  });

  it.each(['public/sw.js', 'src/lib/sw-strategy.ts'])(
    'fails clearly when required input %s is missing',
    async (relativePath) => {
      const root = await fixture('missing-input-build');
      await rm(path.join(root, relativePath));
      const result = generate(root);

      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(relativePath);
    },
  );
});

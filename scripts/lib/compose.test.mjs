import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { parseEnvFile } from './env-files.mjs';

const deploy = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../deploy');
const read = (f) => readFileSync(path.join(deploy, f), 'utf8');
const selfhost = parse(read('compose.selfhost.yml'));
const server = parse(read('compose.server.yml').replace(/!override\s+/g, ''));

/** Variables referenced as ${VAR...} (compose) or {$VAR} (Caddy); `$$` escapes are ignored. */
function referencedVars(text) {
  const out = new Set();
  for (const m of text
    .replace(/\$\$/g, '')
    .matchAll(/\$\{([A-Z_][A-Z0-9_]*)|\{\$([A-Z_][A-Z0-9_]*)\}/g)) {
    out.add(m[1] ?? m[2]);
  }
  return out;
}

describe('compose.selfhost.yml', () => {
  test('has exactly the release services', () => {
    expect(Object.keys(selfhost.services).sort()).toEqual(['api', 'caddy', 'db', 'migrate', 'web']);
  });

  test('only caddy publishes ports', () => {
    for (const [name, svc] of Object.entries(selfhost.services)) {
      if (name === 'caddy') expect(svc.ports?.length).toBeGreaterThan(0);
      else expect(svc.ports, name).toBeUndefined();
    }
  });

  test('api waits for a successful migration and a healthy db', () => {
    expect(selfhost.services.api.depends_on.migrate.condition).toBe(
      'service_completed_successfully',
    );
    expect(selfhost.services.api.depends_on.db.condition).toBe('service_healthy');
    expect(selfhost.services.migrate.command).toEqual(['migrate']);
    expect(selfhost.services.migrate.restart).toBe('no');
  });

  test('app images are pinned to BARAKAH_VERSION', () => {
    for (const name of ['web', 'api', 'migrate']) {
      expect(selfhost.services[name].image, name).toMatch(/:\$\{BARAKAH_VERSION:\?[^}]*\}$/);
    }
  });

  test('every variable used is documented in deploy/.env.example', () => {
    const documented = new Set(parseEnvFile(read('.env.example')).keys());
    const used = new Set([
      ...referencedVars(read('compose.selfhost.yml')),
      ...referencedVars(read('compose.server.yml')),
      ...referencedVars(read('Caddyfile')),
      ...referencedVars(read('Caddyfile.server')),
    ]);
    expect([...used].filter((v) => !documented.has(v))).toEqual([]);
  });

  test('deploy/.env.example can be loaded by a shell, as remote-deploy.sh does', () => {
    const values = read('.env.example')
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.slice(line.indexOf('=') + 1));
    const safe = /^([\w./:@%+,-]*|"[^"$`\\]*")$/;
    expect(values.filter((v) => !safe.test(v))).toEqual([]);
  });
});

test('compose.server.yml backup service only runs on demand', () => {
  expect(server.services.backup.profiles).toEqual(['backup']);
});

test('server overlay adds site and docs without changing the self-host service set', () => {
  expect(Object.keys(server.services)).toEqual(
    expect.arrayContaining(['site', 'docs', 'web', 'caddy']),
  );
  expect(Object.keys(selfhost.services).sort()).toEqual(['api', 'caddy', 'db', 'migrate', 'web']);
  expect(server.services.site.image).toContain('/barakah-site:');
  expect(server.services.docs.image).toContain('/barakah-docs:');
  expect(server.services.web.environment.COOKIE_DOMAIN).toBe('${COOKIE_DOMAIN:-}');
  expect(server.services.caddy.volumes.join(' ')).toContain('Caddyfile.server');
  expect(read('compose.server.yml')).toContain('!override');
});

test('server Caddyfile routes the three public domains to their app services', () => {
  const caddy = read('Caddyfile.server');
  expect(caddy).toContain('{$BARAKAH_SITE_DOMAIN}');
  expect(caddy).toContain('reverse_proxy site:3000');
  expect(caddy).toContain('handle /api/*');
  expect(caddy).toContain('reverse_proxy api:4000');
  expect(caddy).toContain('reverse_proxy web:3000');
  expect(caddy).toContain('{$BARAKAH_DOCS_DOMAIN}');
  expect(caddy).toContain('reverse_proxy docs:3000');
});

test('backup fails when pg_dump fails (pipefail)', () => {
  expect(server.services.backup.command.join(' ')).toMatch(/-o pipefail/);
});

test.each(['Caddyfile', 'Caddyfile.server'])(
  '%s sends the security headers on every host',
  (file) => {
    const caddy = read(file);
    const hosts = caddy.match(/^\{\$\w+\} \{\n\timport security\n/gm);
    expect(hosts).toHaveLength(caddy.match(/^\{\$/gm).length);
    expect(caddy).toContain('Strict-Transport-Security');
  },
);

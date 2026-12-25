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

describe('compose.coolify.yml', () => {
  const text = read('compose.coolify.yml');
  const coolify = parse(text);
  const services = Object.entries(coolify.services);
  const gateway = coolify.services.gateway.command.join('\n');

  test('runs the server services behind one gateway', () => {
    expect(Object.keys(coolify.services).sort()).toEqual(
      ['api', 'db', 'docs', 'gateway', 'migrate', 'site', 'web'].sort(),
    );
  });

  test('publishes no port and names no network or container: other apps share the server', () => {
    for (const [name, svc] of services) {
      expect(svc.ports, name).toBeUndefined();
      expect(svc.networks, name).toBeUndefined();
      expect(svc.container_name, name).toBeUndefined();
    }
    expect(coolify.networks).toBeUndefined();
  });

  test('every service has a memory limit, 2 GB together at most', () => {
    const limits = services.map(([, svc]) => Number(/^(\d+)m$/.exec(svc.mem_limit)?.[1]));
    expect(limits.filter((n) => !(n > 0))).toEqual([]);
    expect(limits.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(2048);
  });

  test('every service keeps its logs as small as on our own server', () => {
    for (const [name, svc] of services) {
      expect(svc.logging, name).toEqual(server.services.api.logging);
    }
  });

  test('the migration runs once, before the api, and does not count as a stopped service', () => {
    expect(coolify.services.migrate.command).toEqual(['migrate']);
    expect(coolify.services.migrate.restart).toBe('no');
    expect(coolify.services.migrate.exclude_from_hc).toBe(true);
    expect(coolify.services.api.depends_on.migrate.condition).toBe(
      'service_completed_successfully',
    );
  });

  test('the app services get the same settings as on our own server', () => {
    const own = (name) => ({
      ...selfhost.services[name]?.environment,
      ...server.services[name]?.environment,
    });
    for (const name of ['api', 'web', 'site', 'docs', 'migrate']) {
      const keys = (env) => Object.keys(env).filter((k) => k !== '<<');
      expect(keys(coolify.services[name].environment), name).toEqual(
        expect.arrayContaining(keys(own(name))),
      );
    }
  });

  test('the gateway sends the headers and routes of Caddyfile.server', () => {
    const lines = (s) => s.split('\n').map((l) => l.trim());
    const wanted = lines(read('Caddyfile.server')).filter((l) =>
      /^(\?|handle|reverse_proxy|encode)/.test(l),
    );
    expect(wanted.length).toBeGreaterThan(8);
    expect(lines(gateway)).toEqual(expect.arrayContaining(wanted));
    expect(gateway.match(/^:8\d \{\n\s*import security$/gm)).toHaveLength(3);
  });

  test("the gateway passes on the visitor's address, which the sign-in limits count by", () => {
    expect(gateway).toContain('trusted_proxies static private_ranges');
  });

  test('the gateway has no $: Coolify and compose would replace it', () => {
    expect(gateway).not.toContain('$');
  });

  test('every variable is explained in the runbook', () => {
    const runbook = readFileSync(path.join(deploy, '../docs/runbooks/coolify.md'), 'utf8');
    expect([...referencedVars(text)].filter((v) => !runbook.includes(`\`${v}\``))).toEqual([]);
  });
});

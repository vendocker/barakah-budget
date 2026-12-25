import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';

const gh = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../.github');
const load = (rel) => parse(readFileSync(path.join(gh, rel), 'utf8'));

describe('GitHub workflows', () => {
  test('every workflow parses', () => {
    for (const f of readdirSync(path.join(gh, 'workflows'))) {
      expect(() => load(`workflows/${f}`), f).not.toThrow();
    }
  });

  test('CI runs every required check', () => {
    const ci = load('workflows/ci.yml');
    expect(Object.keys(ci.jobs)).toEqual(
      expect.arrayContaining([
        'checks',
        'e2e',
        'migrations',
        'static',
        'design',
        'pr-title',
        'main-source',
        'docker',
      ]),
    );
    expect(ci.permissions).toEqual({ contents: 'read' });
  });

  test('staging builds through CI and pushes images before deploying', () => {
    const s = load('workflows/deploy-staging.yml');
    expect(s.jobs.ci.uses).toBe('./.github/workflows/ci.yml');
    expect(s.jobs.ci.with['push-images']).toBe(true);
    expect(s.jobs.deploy.needs).toEqual(['ci']);
    expect(s.jobs.deploy.environment.name).toBe('staging');
  });

  test('staging deploy is skipped with a notice when deploy secrets are missing', () => {
    const steps = load('workflows/deploy-staging.yml').jobs.deploy.steps;
    const check = steps.find((st) => st.id === 'secrets');
    expect(Object.keys(check.env).sort()).toEqual([
      'STAGING_ENV_FILE',
      'STAGING_HOST',
      'STAGING_KNOWN_HOSTS',
      'STAGING_SSH_KEY',
    ]);
    expect(check.run).toContain('::notice');
    for (const st of steps.filter((x) => x !== check)) {
      expect(st.if).toBe("steps.secrets.outputs.ready == 'true'");
    }
  });

  test('production deploy is gated on the production environment after promotion', () => {
    const r = load('workflows/release.yml');
    expect(r.on.push.tags).toEqual(['v*.*.*']);
    expect(r.jobs['deploy-production'].needs).toEqual(['promote']);
    expect(r.jobs['deploy-production'].environment.name).toBe('production');
    const steps = JSON.stringify(r.jobs.promote.steps);
    expect(steps).toContain('imagetools create');
    expect(steps).not.toContain('build-push-action');
  });
});

test('PR image builds use the PR head commit, the one release looks for', () => {
  const ci = load('workflows/ci.yml');
  const checkout = ci.jobs['image-source'].steps.find((s) =>
    String(s.uses).startsWith('actions/checkout'),
  );
  expect(checkout.with.ref).toContain('github.event.pull_request.head.sha');
});

test('release uploads the env example under a name GitHub keeps', () => {
  const r = load('workflows/release.yml');
  const rel = r.jobs.promote.steps.find((s) => String(s.uses).startsWith('softprops/'));
  expect(rel.with.files).toContain('env.example');
  expect(rel.with.files).not.toContain('.env.example');
});

test('CI builds site and docs images and release promotes all four apps', () => {
  const ci = load('workflows/ci.yml');
  expect(ci.jobs.images.strategy.matrix.app).toEqual(['api', 'web', 'site', 'docs']);
  expect(ci.jobs.docker.env.APPS).toBe('api web site docs');
  const release = load('workflows/release.yml');
  expect(JSON.stringify(release.jobs.promote.steps)).toContain('barakah-site barakah-docs');
});

test('actions from others are pinned to a commit, because a tag can be moved', () => {
  const files = ['workflows', 'actions/setup', 'actions/remote-deploy'].flatMap((dir) =>
    readdirSync(path.join(gh, dir)).map((f) => path.join(gh, dir, f)),
  );
  const uses = files.flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/uses: ([\w-]+\/[^\s]+)/g)].map((m) => m[1]),
  );
  const others = uses.filter((u) => !u.startsWith('actions/'));
  expect(others.length).toBeGreaterThan(5);
  expect(others.filter((u) => !/@[0-9a-f]{40}$/.test(u))).toEqual([]);
});

test('a release ships the restore script the self-hosting guide uses', () => {
  const r = load('workflows/release.yml');
  const rel = r.jobs.promote.steps.find((s) => String(s.uses).startsWith('softprops/'));
  expect(rel.with.files).toContain('deploy/restore.sh');
});

describe('images for both kinds of server', () => {
  const { images, docker, 'image-source': source } = load('workflows/ci.yml').jobs;

  test('each is built on a machine of its own kind, from the same commit', () => {
    expect(images.strategy.matrix.arch).toEqual(['amd64', 'arm64']);
    expect(images['runs-on']).toContain("matrix.arch == 'arm64' && 'ubuntu-24.04-arm'");
    const checkout = images.steps.find((s) => String(s.uses).startsWith('actions/checkout'));
    expect(checkout.with.ref).toBe('${{ needs.image-source.outputs.sha }}');
    expect(source.outputs.sha).toBeTruthy();
    expect(Object.keys(images.strategy.matrix)).toEqual(['app', 'arch']);
    const build = images.steps.find((s) => String(s.uses).startsWith('docker/build-push-action'));
    expect(build.with.tags).toMatch(/:sha-\$\{\{ [^}]+ \}\}-\$\{\{ matrix\.arch \}\}$/);
    expect(build['continue-on-error'] ?? images['continue-on-error']).toBeUndefined();
  });

  test('a build that failed or never ran is not green: GitHub takes a skipped check for a pass', () => {
    expect(docker.name).toBe('Docker images');
    expect(docker.needs).toEqual(['image-source', 'images']);
    expect(docker.if).toBe('always()');
    expect(docker.steps[0].env.RESULT).toBe('${{ needs.images.result }}');
    const run = (RESULT) =>
      spawnSync('bash', ['-e', '-c', docker.steps[0].run], { env: { ...process.env, RESULT } });
    expect(run('success').status).toBe(0);
    for (const result of ['failure', 'cancelled', 'skipped']) expect(run(result).status).toBe(1);
  });

  test('one tag holds both, so a server gets the one that fits', () => {
    const join = docker.steps.find((s) => String(s.run).includes('imagetools create'));
    expect(join.if).toBe("needs.image-source.outputs.push == 'true'");
    expect(join.run).toContain('"$image:sha-$SHA-amd64" "$image:sha-$SHA-arm64"');
    expect(join.run).toContain('"$image:develop"');
  });
});

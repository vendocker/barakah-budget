import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const script = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../deploy/server/remote-deploy.sh',
);
const settings = 'BARAKAH_DOMAIN=a.test\nBARAKAH_SITE_DOMAIN=b.test\nBARAKAH_DOCS_DOMAIN=c.test\n';
let dir;

const file = (name) => path.join(dir, name);
const read = (name) => readFileSync(file(name), 'utf8');
function stub(name, body) {
  writeFileSync(file(`bin/${name}`), `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(file(`bin/${name}`), 0o755);
}
const deploy = (tag, input = settings) =>
  spawnSync('bash', [script, tag, 'staging'], {
    input,
    encoding: 'utf8',
    env: { PATH: `${file('bin')}:${process.env.PATH}`, BARAKAH_DIR: dir, TAG_NOW: tag },
  });

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'barakah-deploy-'));
  mkdirSync(file('bin'));
  stub('sleep', '');
  stub('curl', 'echo "{\\"version\\":\\"$TAG_NOW\\"}"');
  stub(
    'docker',
    `echo "$*" >> "${dir}/calls"
case "$*" in
  *"config --quiet") grep -q BARAKAH_DOMAIN .env.next ;;
  *"run --rm migrate") [ ! -e migration-fails ] ;;
  "image ls"*) printf 'ghcr.io/x/barakah-api:%s\\n' v1 v2 v3; echo caddy:2-alpine ;;
esac`,
  );
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe.skipIf(process.platform === 'win32')('remote-deploy.sh', () => {
  const removed = () =>
    read('calls')
      .split('\n')
      .filter((c) => c.startsWith('image rm'))
      .join(' ');

  test('deploys to a server that has no settings yet', () => {
    const run = deploy('v1');
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(read('.env')).toBe(`${settings}BARAKAH_VERSION=v1\nAPP_ENV=staging\n`);
  });

  test.each([
    ['empty', ''],
    ['not readable by a shell', `${settings}MAIL_FROM=Barakah <no-reply@a.test>\n`],
  ])('keeps the settings that work when the new ones are %s', (_, input) => {
    writeFileSync(file('.env'), 'old');
    const run = deploy('v2', input);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('nothing was changed');
    expect(read('.env')).toBe('old');
    expect(existsSync(file('.env.next'))).toBe(false);
  });

  test('keeps the images of the last version that was healthy', () => {
    expect(deploy('v1').status).toBe(0);
    writeFileSync(file('migration-fails'), '');
    expect(deploy('v2').status).toBe(1);
    rmSync(file('migration-fails'));
    writeFileSync(file('calls'), '');
    expect(deploy('v3').status).toBe(0);
    expect(removed()).toBe('image rm ghcr.io/x/barakah-api:v2');
    // The same version again: v1 is still the one to go back to.
    writeFileSync(file('calls'), '');
    expect(deploy('v3').status).toBe(0);
    expect(removed()).toBe('image rm ghcr.io/x/barakah-api:v2');
  });
});

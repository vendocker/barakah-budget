import { spawnSync } from 'node:child_process';

const shell = process.platform === 'win32';

/** Run a command with inherited output; throws on non-zero exit. */
export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell, ...opts });
  if (r.status !== 0) {
    throw new Error(`Command failed (${r.status ?? r.signal}): ${cmd} ${args.join(' ')}`);
  }
}

/** Run a command and return trimmed stdout, or null if it fails or is missing. */
export function capture(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', shell, ...opts });
  return r.status === 0 ? r.stdout.trim() : null;
}

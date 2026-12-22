import { capture, run } from './exec.mjs';

const env = () => ({ ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' });

/** pnpm on PATH if available, else through Corepack; null if neither works. */
export function resolvePnpm() {
  const direct = capture('pnpm', ['--version']);
  if (direct) return { cmd: 'pnpm', pre: [], version: direct, onPath: true };
  const viaCorepack = capture('corepack', ['pnpm', '--version'], { env: env() });
  if (viaCorepack) return { cmd: 'corepack', pre: ['pnpm'], version: viaCorepack, onPath: false };
  return null;
}

/** Run pnpm with the given args; throws on failure. */
export function runPnpm(pnpm, args, opts = {}) {
  run(pnpm.cmd, [...pnpm.pre, ...args], { ...opts, env: { ...env(), ...opts.env } });
}

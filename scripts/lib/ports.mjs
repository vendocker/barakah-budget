import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { parseEnvFile } from './env-files.mjs';

export const BASE_PORTS = { web: 3000, api: 4000 };
const STEP = 10;
const MAX_TRIES = 50;

/** @param {number} offset */
export function portsFor(offset) {
  return { web: BASE_PORTS.web + STEP * offset, api: BASE_PORTS.api + STEP * offset };
}

/**
 * Lowest offset k >= 1 not claimed by another worktree whose web and api ports are both free.
 * @param {number[]} claimedOffsets
 * @param {(port: number) => Promise<boolean>} isFree
 */
export async function pickPortOffset(claimedOffsets, isFree) {
  const claimed = new Set(claimedOffsets);
  for (let k = 1; k <= MAX_TRIES; k++) {
    if (claimed.has(k)) continue;
    const { web, api } = portsFor(k);
    if ((await isFree(web)) && (await isFree(api))) return k;
  }
  throw new Error(
    `No free port pair found after ${MAX_TRIES} tries (ports ${BASE_PORTS.web}+ / ${BASE_PORTS.api}+).`,
  );
}

/** Offsets already used by worktrees, read from their apps/api/.env PORT. */
export function readClaimedOffsets(worktreePaths) {
  const out = [];
  for (const wt of worktreePaths) {
    const file = path.join(wt, 'apps/api/.env');
    if (!existsSync(file)) continue;
    const port = Number(parseEnvFile(readFileSync(file, 'utf8')).get('PORT'));
    if (Number.isInteger(port) && port > BASE_PORTS.api && (port - BASE_PORTS.api) % STEP === 0) {
      out.push((port - BASE_PORTS.api) / STEP);
    }
  }
  return out;
}

/** True when nothing is listening on the port. */
export function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port);
  });
}

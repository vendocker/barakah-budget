import { existsSync, readFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { parseEnvFile } from './env-files.mjs';

export const BASE_PORTS = { web: 3000, api: 4000, site: 3001, docs: 3002 };
const STEP = 10;
const MAX_TRIES = 50;

/** @param {number} offset */
export function portsFor(offset) {
  return Object.fromEntries(
    Object.entries(BASE_PORTS).map(([app, port]) => [app, port + STEP * offset]),
  );
}

/**
 * Lowest offset k >= 1 not claimed by another worktree whose four app ports are all free.
 * @param {number[]} claimedOffsets
 * @param {(port: number) => Promise<boolean>} isFree
 */
export async function pickPortOffset(claimedOffsets, isFree) {
  const claimed = new Set(claimedOffsets);
  for (let k = 1; k <= MAX_TRIES; k++) {
    if (claimed.has(k)) continue;
    const ports = portsFor(k);
    let allFree = true;
    for (const port of Object.values(ports)) {
      if (!(await isFree(port))) {
        allFree = false;
        break;
      }
    }
    if (allFree) return k;
  }
  throw new Error(
    `No free port set for all apps after ${MAX_TRIES} tries (web ${BASE_PORTS.web}+, api ${BASE_PORTS.api}+, site ${BASE_PORTS.site}+, docs ${BASE_PORTS.docs}+).`,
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

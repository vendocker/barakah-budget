import { capture, run } from './exec.mjs';

export const DEV_COMPOSE_PROJECT = 'barakah-dev';

/** @returns {string | null} problem description, or null when Docker + Compose v2 are usable */
export function dockerProblem() {
  if (capture('docker', ['--version']) === null) {
    return 'Docker is not installed. Install Docker Desktop (Windows/macOS) or Docker Engine (Linux), or rerun with --skip-docker and an existing Postgres.';
  }
  if (capture('docker', ['info', '--format', '{{.ServerVersion}}']) === null) {
    return 'Docker is installed but not running. Start Docker Desktop / the docker service and rerun.';
  }
  if (capture('docker', ['compose', 'version', '--short']) === null) {
    return 'Docker Compose v2 is missing (`docker compose`). Update Docker.';
  }
  return null;
}

export function devInfraUp(repoRoot) {
  run(
    'docker',
    ['compose', '-p', DEV_COMPOSE_PROJECT, '-f', 'deploy/compose.dev.yml', 'up', '-d', '--wait'],
    {
      cwd: repoRoot,
    },
  );
}

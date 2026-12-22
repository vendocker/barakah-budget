/** Database bootstrap for local dev. Loaded only after `pnpm install` (needs `pg`). */
import pg from 'pg';

const SAFE_NAME = /^[a-z0-9_]{1,63}$/;

function assertSafe(name) {
  if (!SAFE_NAME.test(name)) throw new Error(`Unsafe database name: ${JSON.stringify(name)}`);
}

async function withClient(adminUrl, fn) {
  const client = new pg.Client({ connectionString: adminUrl });
  try {
    await client.connect();
  } catch (err) {
    const { hostname, port } = new URL(adminUrl);
    const code =
      err?.code ?? err?.errors?.[0]?.code ?? (err instanceof Error ? err.message : 'error');
    throw new Error(
      `Cannot connect to Postgres at ${hostname}:${port || 5432} (${code}). Is Docker running (\`pnpm infra:up\`), or is your own Postgres up?`,
    );
  }
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Admin connection URL: same server and credentials, `postgres` maintenance database. */
export function adminUrlFrom(databaseUrl) {
  const u = new URL(databaseUrl);
  u.pathname = '/postgres';
  return u.toString();
}

export function databaseNameFrom(databaseUrl) {
  return decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
}

/** @returns {Promise<string[]>} the names that were created */
export async function ensureDatabases(adminUrl, names) {
  names.forEach(assertSafe);
  return withClient(adminUrl, async (c) => {
    const { rows } = await c.query('SELECT datname FROM pg_database WHERE datname = ANY($1)', [
      names,
    ]);
    const existing = new Set(rows.map((r) => r.datname));
    const created = [];
    for (const n of names) {
      if (existing.has(n)) continue;
      await c.query(`CREATE DATABASE "${n}"`);
      created.push(n);
    }
    return created;
  });
}

export async function listDatabases(adminUrl, prefix) {
  return withClient(adminUrl, async (c) => {
    const { rows } = await c.query(
      'SELECT datname FROM pg_database WHERE datname LIKE $1 ORDER BY 1',
      [`${prefix}%`],
    );
    return rows.map((r) => r.datname);
  });
}

export async function dropDatabases(adminUrl, names) {
  names.forEach(assertSafe);
  await withClient(adminUrl, async (c) => {
    for (const n of names) await c.query(`DROP DATABASE IF EXISTS "${n}" WITH (FORCE)`);
  });
}

import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import './setup-e2e.js';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const FIXTURE = fileURLToPath(new URL('fixtures/supabase-source.sql', import.meta.url));

const base = process.env.DATABASE_URL_TEST as string;
// Of this checkout alone, and short: Postgres cuts names at 63 characters.
const PREFIX = `barakah_move_${createHash('sha256').update(new URL(base).pathname).digest('hex').slice(0, 12)}`;
const NAMES = {
  sourceTemplate: `${PREFIX}_supabase_tpl`,
  targetTemplate: `${PREFIX}_copy_tpl`,
  source: `${PREFIX}_supabase`,
  target: `${PREFIX}_copy`,
};
const urlOf = (database: string) => {
  const url = new URL(base);
  url.pathname = `/${database}`;
  return url.toString();
};
const SOURCE = urlOf(NAMES.source);
const TARGET = urlOf(NAMES.target);

async function on<T>(url: string, use: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await use(client);
  } finally {
    await client.end();
  }
}
const query = (url: string, sql: string) =>
  on(url, async (c) => (await c.query(sql)).rows as Record<string, unknown>[]);
const admin = (sql: string) => query(urlOf('postgres'), sql);
const drop = (name: string) => admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);

async function fresh(name: string, template: string) {
  await drop(name);
  await admin(`CREATE DATABASE "${name}" TEMPLATE "${template}"`);
}

interface Run {
  code: number | null;
  output: string;
}

/** The command as people run it, without anything of the test's own database in its environment. */
function migrate(args: string[] = [], env: Record<string, string> = {}): Promise<Run> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/migrate-from-supabase.mjs', ...args], {
      cwd: ROOT,
      env: { ...process.env, SUPABASE_DB_URL: SOURCE, DATABASE_URL: TARGET, ...env },
    });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

const id = (group: string, n: number) =>
  `00000000-0000-4000-${group}-${String(n).padStart(12, '0')}`;
const user = (n: number) => id('8000', n);
const HOUSEHOLD_LEDGER = id('9000', 9);

const TABLES = [
  ...['user', 'oauth_account', 'household', 'household_member', 'household_invite', 'ledger'],
  ...['savings_sector', 'month', 'income_line', 'verdict', 'plan_item', 'expense', 'transfer'],
  ...['sector_entry', 'month_close', 'push_subscription', 'reminder_log'],
];
/** Every row of the target, without the times of the copy itself. */
async function contents(): Promise<Record<string, string[]>> {
  const all: Record<string, string[]> = {};
  for (const table of TABLES) {
    const rows = await query(
      TARGET,
      `SELECT to_jsonb(t) - 'updatedAt' - CASE WHEN '${table}' IN ('household', 'ledger')
         THEN 'created_at' WHEN '${table}' = 'push_subscription' THEN 'updated_at' ELSE '' END AS row
       FROM "${table}" t`,
    );
    all[table] = rows.map(({ row }) => JSON.stringify(row)).sort();
  }
  return all;
}
const isEmpty = async () => Object.values(await contents()).every((rows) => rows.length === 0);

describe('migrate-from-supabase', () => {
  beforeAll(async () => {
    await fresh(NAMES.sourceTemplate, 'template0');
    await fresh(NAMES.targetTemplate, 'template0');
    await query(urlOf(NAMES.sourceTemplate), readFileSync(FIXTURE, 'utf8'));
    execFileSync('npx', ['--no', '--', 'prisma', 'migrate', 'deploy'], {
      shell: process.platform === 'win32',
      env: { ...process.env, DATABASE_URL: urlOf(NAMES.targetTemplate) },
    });
  });

  beforeEach(async () => {
    await fresh(NAMES.source, NAMES.sourceTemplate);
    await fresh(NAMES.target, NAMES.targetTemplate);
  });

  afterAll(async () => {
    for (const name of Object.values(NAMES)) await drop(name);
  });

  it('copies everyone and everything', async () => {
    const run = await migrate();
    expect(run.output).toContain('Everything agrees');
    expect(run.code).toBe(0);
    // The address nobody confirmed is left out, and listed.
    expect(run.output).toContain(user(5));

    const counts = Object.fromEntries(
      Object.entries(await contents()).map(([table, rows]) => [table, rows.length]),
    );
    expect(counts).toEqual({
      user: 4,
      oauth_account: 2,
      household: 1,
      household_member: 3,
      household_invite: 1,
      ledger: 5,
      savings_sector: 25,
      month: 3,
      income_line: 2,
      verdict: 2,
      plan_item: 1,
      expense: 3,
      transfer: 1,
      sector_entry: 2,
      month_close: 1,
      push_subscription: 1,
      reminder_log: 1,
    });

    expect(
      await query(
        TARGET,
        `SELECT id, email, phone, "displayName", locale, timezone, "reminderTime", "reminderEmail",
           "reminderPush", "createdAt"::text FROM "user" ORDER BY id`,
      ),
    ).toEqual([
      {
        id: user(1),
        email: 'amina@example.com',
        phone: null,
        displayName: 'আমিনা',
        locale: 'en',
        timezone: 'Asia/Riyadh',
        reminderTime: '07:35',
        reminderEmail: false,
        reminderPush: true,
        createdAt: '2026-01-02 04:00:00',
      },
      expect.objectContaining({ id: user(2), email: null, phone: '+8801712345678' }),
      expect.objectContaining({ id: user(3), email: null, phone: null, displayName: 'Nadia' }),
      // The address Karim typed was never confirmed: it may be someone else's.
      expect.objectContaining({ id: user(4), email: null, phone: '+8801812345678' }),
    ]);
    expect(
      await query(TARGET, `SELECT provider, subject, user_id FROM oauth_account ORDER BY subject`),
    ).toEqual([
      { provider: 'google', subject: 'google-sub-1', user_id: user(1) },
      { provider: 'google', subject: 'google-sub-3', user_id: user(3) },
    ]);
    expect(await query(TARGET, 'SELECT token FROM household_invite')).toEqual([
      { token: 'open-invite' },
    ]);

    expect(
      await query(
        TARGET,
        `SELECT id, spent_on::text, amount_minor, payment_method, plan_item_id,
           original_plan_item_id, created_by, created_at::text FROM expense ORDER BY id`,
      ),
    ).toEqual([
      {
        id: id('8d00', 1),
        spent_on: '2026-01-31',
        amount_minor: '14949',
        payment_method: 'BKASH',
        plan_item_id: id('8c00', 1),
        original_plan_item_id: id('8c00', 1),
        created_by: user(1),
        created_at: '2026-01-31 17:59:59.123',
      },
      // Its plan item was deleted, and its author has left the household.
      expect.objectContaining({
        id: id('8d00', 2),
        amount_minor: '7',
        plan_item_id: null,
        created_by: user(4),
      }),
      // The account of its author is gone.
      expect.objectContaining({
        id: id('8d00', 3),
        amount_minor: '123456789',
        created_by: null,
      }),
    ]);
    expect(
      await query(TARGET, 'SELECT trim_scale(quantity)::text q, unit_price_minor p FROM plan_item'),
    ).toEqual([{ q: '2.125', p: '7035' }]);
    expect(await query(TARGET, 'SELECT max(saving_goal_minor)::text goal FROM month')).toEqual([
      { goal: '999999999999' },
    ]);
    expect(
      await query(TARGET, 'SELECT amount_minor FROM sector_entry ORDER BY amount_minor'),
    ).toEqual([{ amount_minor: '-11' }, { amount_minor: '70010' }]);
  });

  it('gives a ledger the five sectors it had, not five more', async () => {
    expect((await migrate()).code).toBe(0);
    expect(
      await query(TARGET, 'SELECT DISTINCT count(*)::int n FROM savings_sector GROUP BY ledger_id'),
    ).toEqual([{ n: 5 }]);
    expect(
      await query(
        TARGET,
        `SELECT name, target_minor, split_percent::text FROM savings_sector
         WHERE ledger_id = '${HOUSEHOLD_LEDGER}' AND kind = 'EMERGENCY'`,
      ),
    ).toEqual([{ name: 'Rainy days', target_minor: '6000050', split_percent: '33.33' }]);
  });

  it('gives the same as a clean run when it was stopped half-way and run again', async () => {
    expect((await migrate()).code).toBe(0);
    const clean = await contents();

    await fresh(NAMES.target, NAMES.targetTemplate);
    await query(TARGET, 'ALTER TABLE expense ADD CONSTRAINT stop CHECK (amount_minor < 1000)');
    const stopped = await migrate();
    expect(stopped.code).toBe(1);
    const half = await contents();
    expect(half.household).toEqual(clean.household);
    // One group is one transaction: what came before the expenses is not there either.
    expect(half.plan_item).toEqual([]);
    await query(TARGET, 'ALTER TABLE expense DROP CONSTRAINT stop');

    // The people of the first run are there now.
    const refused = await migrate();
    expect(refused.code).toBe(1);
    expect(refused.output).toContain('--resume');

    // A change between the two runs is copied as well.
    await query(SOURCE, `UPDATE households SET name = 'New name'`);
    expect((await migrate(['--resume'])).code).toBe(0);
    const again = await contents();
    expect(again.household?.[0]).toContain('New name');
    expect({ ...again, household: clean.household }).toEqual(clean);
  });

  it('leaves out on --resume what was too old by then', async () => {
    await query(
      TARGET,
      'ALTER TABLE push_subscription ADD CONSTRAINT stop CHECK (false) NOT VALID',
    );
    expect((await migrate()).code).toBe(1);
    expect(await query(TARGET, 'SELECT token FROM household_invite')).toHaveLength(1);
    await query(
      TARGET,
      `ALTER TABLE push_subscription DROP CONSTRAINT stop;
       INSERT INTO reminder_log (user_id, local_date) VALUES ('${user(1)}', current_date - 3)`,
    );
    await query(SOURCE, `UPDATE household_invites SET expires_at = now() - interval '1 minute'`);

    const run = await migrate(['--resume']);
    expect(run.output).toContain('Everything agrees');
    expect(run.code).toBe(0);
    expect(await query(TARGET, 'SELECT token FROM household_invite')).toEqual([]);
    expect(await query(TARGET, 'SELECT user_id FROM reminder_log')).toEqual([{ user_id: user(1) }]);
  });

  it('never runs again after a finished copy, so that newer entries stay', async () => {
    expect((await migrate()).code).toBe(0);
    await query(TARGET, `UPDATE expense SET amount_minor = 5 WHERE id = '${id('8d00', 1)}'`);
    const run = await migrate(['--resume']);
    expect(run.code).toBe(1);
    expect(run.output).toContain('finished');
    expect(
      await query(TARGET, `SELECT amount_minor FROM expense WHERE id = '${id('8d00', 1)}'`),
    ).toEqual([{ amount_minor: '5' }]);
  });

  it('does not resume into a database that has people of its own', async () => {
    await query(
      TARGET,
      `INSERT INTO "user" (id, "displayName", "updatedAt") VALUES ('${user(77)}', 'Someone', now())`,
    );
    const run = await migrate(['--resume']);
    expect(run.code).toBe(1);
    expect(run.output).toContain(user(77));
    expect(await query(TARGET, 'SELECT id FROM "user"')).toEqual([{ id: user(77) }]);
  });

  it('does not take a source without people for a finished copy', async () => {
    await query(SOURCE, 'DELETE FROM households; DELETE FROM auth.users');
    const run = await migrate();
    expect(run.code).toBe(1);
    expect(run.output).toContain('nobody to copy');
    // The right address still works afterwards.
    await fresh(NAMES.source, NAMES.sourceTemplate);
    expect((await migrate()).code).toBe(0);
  });

  it('stops at the same email in different case, before it writes', async () => {
    await query(
      SOURCE,
      `INSERT INTO auth.users (id, email, email_confirmed_at)
       VALUES ('${user(6)}', 'AMINA@example.com', now())`,
    );
    const run = await migrate();
    expect(run.code).toBe(1);
    expect(run.output).toMatch(/same email/);
    expect(run.output).toContain(user(1));
    expect(run.output).toContain(user(6));
    expect(await isEmpty()).toBe(true);
  });

  it('stops when an account that was never confirmed has entries or a household', async () => {
    await query(
      SOURCE,
      `INSERT INTO income_lines (ledger_id, month, label, amount, kind)
         SELECT id, '2026-01-01', 'Pay', 1, 'exact' FROM ledgers WHERE owner_id = '${user(5)}';
       INSERT INTO auth.users (id, email) VALUES ('${user(6)}', 'six@example.com');
       INSERT INTO household_members (household_id, user_id, role)
         VALUES ('${id('a000', 1)}', '${user(6)}', 'viewer')`,
    );
    const run = await migrate();
    expect(run.code).toBe(1);
    expect(run.output).toMatch(new RegExp(`${user(5)}.*never confirmed`));
    expect(run.output).toMatch(new RegExp(`${user(6)}.*never confirmed`));
    expect(await isEmpty()).toBe(true);
  });

  it('lists every row this app would refuse, without the text in it', async () => {
    await query(
      SOURCE,
      `UPDATE profiles SET display_name = 'Secret' || chr(7) WHERE id = '${user(1)}';
       UPDATE auth.users SET phone = '14155550100' WHERE id = '${user(2)}';
       INSERT INTO months (ledger_id, month) VALUES ('${HOUSEHOLD_LEDGER}', '2019-12-01');
       UPDATE income_lines SET label = repeat('x', 61) WHERE id = '${id('b000', 1)}';
       UPDATE plan_items SET quantity = 0.1234567 WHERE id = '${id('8c00', 1)}';
       UPDATE expenses SET spent_on = '2019-12-31' WHERE id = '${id('8d00', 2)}';
       UPDATE savings_sectors SET sort = -1 WHERE id = '${id('8f00', 1)}';
       UPDATE sector_entries SET note = repeat('x', 501) WHERE id = '${id('8f01', 1)}';
       UPDATE expenses SET name = 'Secret name' WHERE id = '${id('8d00', 3)}';
       UPDATE verdicts SET item_key = ' PHONE ' WHERE item_key = 'phone';
       UPDATE push_subscriptions SET endpoint = 'https://10.0.0.1/x'`,
    );
    const run = await migrate();
    expect(run.code).toBe(1);
    for (const row of [
      `user ${user(1)}: displayName`,
      `user ${user(2)}: phone`,
      `month ${HOUSEHOLD_LEDGER} 2019-12-01`,
      `income_line ${id('b000', 1)}: label`,
      `plan_item ${id('8c00', 1)}: quantity`,
      `expense ${id('8d00', 2)}: spentOn`,
      `expense ${id('8d00', 3)}: itemKey`,
      `verdict ${HOUSEHOLD_LEDGER} of 2026-01-13T03:30:00.000Z: itemKey`,
      `savings_sector ${id('8f00', 1)}: sort`,
      `sector_entry ${id('8f01', 1)}: note`,
      `push_subscription ${id('8f02', 1)}: endpoint`,
    ]) {
      expect(run.output).toContain(row);
    }
    expect(run.output).toContain('11 problems');
    expect(run.output).not.toContain('Secret');
    expect(await isEmpty()).toBe(true);
  });

  it('reads one moment: a row added during the run is not half copied', async () => {
    await on(SOURCE, async (writer) => {
      await writer.query('BEGIN');
      // Holds the run back where it comes to the expenses, after it has read the plan items.
      await writer.query('LOCK TABLE expenses IN ACCESS EXCLUSIVE MODE');
      const running = migrate();
      await expect
        .poll(
          () =>
            admin(`SELECT 1 FROM pg_stat_activity WHERE datname = '${NAMES.source}'
                   AND wait_event_type = 'Lock'`),
          { timeout: 20_000 },
        )
        .toHaveLength(1);
      await writer.query(
        `INSERT INTO plan_items (id, ledger_id, month, name, item_key, quantity, unit_price, tier)
           VALUES ('${id('8c00', 7)}', '${HOUSEHOLD_LEDGER}', '2026-01-01', 'Tea', 'tea', 1, 5, 'want');
         INSERT INTO expenses (ledger_id, spent_on, name, item_key, amount, payment_method,
             plan_item_id, tier)
           VALUES ('${HOUSEHOLD_LEDGER}', '2026-01-09', 'Tea', 'tea', 5, 'cash', '${id('8c00', 7)}', 'want')`,
      );
      await writer.query('COMMIT');
      const run = await running;
      expect(run.output).toContain('Everything agrees');
      expect(run.code).toBe(0);
    });
    expect(await query(TARGET, `SELECT 1 FROM expense WHERE name = 'Tea'`)).toEqual([]);
    expect(await query(TARGET, `SELECT 1 FROM plan_item WHERE name = 'Tea'`)).toEqual([]);
  });

  it('fails and is not finished when a figure in the target is one paisa off', async () => {
    await query(
      TARGET,
      `CREATE FUNCTION short() RETURNS trigger LANGUAGE plpgsql AS
         'BEGIN NEW.amount_minor := NEW.amount_minor - 1; RETURN NEW; END';
       CREATE TRIGGER short BEFORE INSERT ON expense FOR EACH ROW
         WHEN (NEW.amount_minor = 14949) EXECUTE FUNCTION short()`,
    );
    const run = await migrate();
    expect(run.code).toBe(1);
    expect(run.output).toMatch(
      new RegExp(`${HOUSEHOLD_LEDGER}.*expenses.*2026-01-01.*14956.*14955`),
    );
    // It can be put right with --resume.
    expect((await migrate(['--resume'])).output).toContain('Everything agrees');
  });

  it('writes nothing on a dry run, and says what it would copy', async () => {
    const run = await migrate(['--dry-run']);
    expect(run.code).toBe(0);
    expect(run.output).toMatch(/savings_sector\s+25/);
    // The server offers one of the two, next to Google.
    expect(run.output).toContain('Can sign in only by email: 0, only by phone: 2.');
    expect(await isEmpty()).toBe(true);
    expect((await migrate()).code).toBe(0);
  });

  it('does not take the rows a role may not see for rows that are not there', async () => {
    const reader = `${PREFIX}_reader`;
    const asReader = new URL(SOURCE);
    asReader.username = reader;
    asReader.password = 'reader';
    await admin(`DROP ROLE IF EXISTS "${reader}"`);
    await admin(`CREATE ROLE "${reader}" LOGIN PASSWORD 'reader'`);
    try {
      await query(
        SOURCE,
        `GRANT USAGE ON SCHEMA auth, public TO "${reader}";
         GRANT SELECT ON ALL TABLES IN SCHEMA auth, public TO "${reader}"`,
      );
      const run = await migrate([], { SUPABASE_DB_URL: asReader.toString() });
      expect(run.code).toBe(1);
      expect(run.output).toContain('row-level security');
    } finally {
      await drop(NAMES.source);
      await admin(`DROP ROLE "${reader}"`);
    }
  });

  it('never prints an address or its password', async () => {
    const secret = 'S3cret-pass';
    const wrongPassword = new URL(SOURCE);
    wrongPassword.username = 'nobody_here';
    wrongPassword.password = secret;
    const nowhere = `postgresql://u:${secret}@127.0.0.1:1/x`;
    const runs = await Promise.all([
      migrate([], { SUPABASE_DB_URL: wrongPassword.toString() }),
      migrate([], { SUPABASE_DB_URL: nowhere }),
      migrate([], { DATABASE_URL: nowhere }),
      migrate([], { SUPABASE_DB_URL: `postgresql://u:${secret}#/x@host/x` }),
      migrate([nowhere]),
    ]);
    for (const { code, output } of runs) {
      expect(code).toBe(1);
      expect(output).not.toBe('');
      expect(output).not.toContain(secret);
    }
  });
});

#!/usr/bin/env node
// `pnpm db:migrate-from-supabase [--dry-run] [--resume]`: copies every person and every figure of
// the live dev-taki app into this app's database, once. See docs/runbooks/supabase-migration.md.
//   SUPABASE_DB_URL  where from; only read
//   DATABASE_URL     where to; migrated, and without people
// Both come from the environment and never from the command line, where others could see them.
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { tsImport } from 'tsx/esm/api';
import { findProblems, redact } from './lib/supabase-check.mjs';
import * as map from './lib/supabase-mapping.mjs';
import { readSource } from './lib/supabase-source.mjs';
import { formatReport, readTarget, verify } from './lib/supabase-verify.mjs';

const { SUPABASE_DB_URL, DATABASE_URL } = process.env;
const FLAGS = ['--dry-run', '--resume'];
/** Prisma gives a transaction five seconds; the largest group may need much longer. */
const TRANSACTION = { maxWait: 60_000, timeout: 60 * 60_000 };

const byId = ({ id, ...data }) => [{ id }, data];
const byPair = (name) => (data) => {
  const [a, b] = name.split('_');
  const { [a]: _a, [b]: _b, ...rest } = data;
  return [{ [name]: { [a]: data[a], [b]: data[b] } }, rest];
};
/** Per table: the Prisma model, the row for it, and how to split that into its key and the rest. */
const WRITERS = {
  user: ['user', (r) => map.mapUser(r.auth, r.profile), byId],
  oauth_account: ['oAuthAccount', map.mapOAuthAccount, byPair('provider_subject')],
  household: ['household', map.mapHousehold, byId],
  household_member: ['householdMember', map.mapHouseholdMember, byPair('householdId_userId')],
  household_invite: ['householdInvite', map.mapHouseholdInvite, byId],
  ledger: ['ledger', map.mapLedger, byId],
  savings_sector: ['savingsSector', map.mapSavingsSector, byId],
  month: ['month', map.mapMonth, byPair('ledgerId_month')],
  income_line: ['incomeLine', map.mapIncomeLine, byId],
  verdict: ['verdict', map.mapVerdict, byPair('ledgerId_itemKey')],
  plan_item: ['planItem', map.mapPlanItem, byId],
  expense: ['expense', map.mapExpense, byId],
  transfer: ['transfer', map.mapTransfer, byId],
  sector_entry: ['sectorEntry', map.mapSectorEntry, byId],
  month_close: ['monthClose', map.mapMonthClose, byPair('ledgerId_month')],
  push_subscription: ['pushSubscription', map.mapPushSubscription, byId],
  reminder_log: ['reminderLog', map.mapReminderLog, byPair('userId_localDate')],
};

/**
 * What is copied of these depends on the time of the run. They are written anew each time, or an
 * invite that expired since a stopped run would stay, and the comparison could never agree again.
 */
const BY_TIME = new Set(['household_invite', 'reminder_log']);

/** An error whose text is all there is to say. */
class Refusal extends Error {}

function connectionOf(name, url) {
  if (!url) throw new Refusal(`${name} is not set.`);
  if (!URL.canParse(url) || !/^postgres(ql)?:$/.test(new URL(url).protocol)) {
    throw new Refusal(
      `${name} is not a postgresql:// address. Write special characters in the password as %XX.`,
    );
  }
  const client = new pg.Client({ connectionString: url });
  // A lost connection fails the next query; without this it would end the process with a dump.
  client.on('error', () => {});
  return client;
}

/** What a target must be, before anything is read or written. */
async function checkTarget(target, resume) {
  const finished = await target.query(`SELECT to_regclass('supabase_copy.finished') AS t`);
  if (finished.rows[0].t !== null) {
    throw new Refusal(
      'The copy into this database is finished. Running it again would put old figures over what people entered since.',
    );
  }
  const { rows } = await target.query('SELECT id FROM "user"');
  if (rows.length > 0 && !resume) {
    throw new Refusal(
      `This database has ${rows.length} users already. Use an empty one, or --resume to go on with a copy that was stopped.`,
    );
  }
  return rows.map((r) => r.id);
}

/** The server offers email or phone, next to Google: whoever has only the other cannot sign in. */
function signInCounts({ user, oauth_account }) {
  const withGoogle = new Set(oauth_account.map((a) => a.user_id));
  const others = user
    .filter((u) => !withGoogle.has(u.id))
    .map((u) => map.mapUser(u.auth, u.profile));
  const only = (field, other) => others.filter((u) => u[field] && !u[other]).length;
  return `Can sign in only by email: ${only('email', 'phone')}, only by phone: ${only('phone', 'email')}.`;
}

async function copy(rows) {
  const { PrismaClient } = await tsImport(
    '../apps/api/src/generated/prisma/client.ts',
    import.meta.url,
  );
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
  try {
    for (const [group, tables] of Object.entries(map.GROUPS)) {
      await prisma.$transaction(async (tx) => {
        for (const table of tables) {
          const [model, toData, split] = WRITERS[table];
          if (BY_TIME.has(table)) await tx[model].deleteMany();
          for (const row of rows[table]) {
            const data = toData(row);
            const [where, update] = split(data);
            await tx[model].upsert({ where, create: data, update });
          }
        }
      }, TRANSACTION);
      console.log(`Copied: ${group}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function main(args) {
  // Not repeated in the message: it could be a connection string.
  if (args.some((a) => !FLAGS.includes(a))) {
    throw new Refusal(`Usage: pnpm db:migrate-from-supabase [${FLAGS.join('] [')}]`);
  }
  const source = connectionOf('SUPABASE_DB_URL', SUPABASE_DB_URL);
  const target = connectionOf('DATABASE_URL', DATABASE_URL);
  try {
    await target.connect();
    const present = await checkTarget(target, args.includes('--resume'));
    await source.connect();
    const read = await readSource(source);
    await source.end();

    if (read.rows.user.length === 0) {
      throw new Refusal('There is nobody to copy: is SUPABASE_DB_URL the right project?');
    }
    const strangers = present.filter((id) => !read.rows.user.some((u) => u.id === id));
    if (strangers.length > 0) {
      throw new Refusal(
        `This database has people who are not in the old app, so it is not a copy that was stopped: ${strangers.join(', ')}`,
      );
    }
    const zones = await target.query('SELECT name FROM pg_timezone_names');
    const problems = findProblems(read, new Set(zones.rows.map((z) => z.name)));
    if (problems.length > 0) {
      throw new Refusal(
        `${problems.join('\n')}\n\n${problems.length} problems. Nothing was written. Put them right in the old app, then run this again.`,
      );
    }
    for (const { id } of read.leftOut) console.log(`Left out, never confirmed: user ${id}`);
    for (const { auth } of read.rows.user) {
      for (const field of ['email', 'phone']) {
        if (auth[field] && !auth[`${field}_confirmed`]) {
          console.log(`Copied without its ${field}, which was never confirmed: user ${auth.id}`);
        }
      }
    }

    const tables = Object.fromEntries(map.ORDER.map((t) => [t, read.rows[t].length]));
    if (args.includes('--dry-run')) {
      for (const table of map.ORDER) read.rows[table].forEach(WRITERS[table][1]);
      for (const [name, n] of Object.entries(tables)) {
        console.log(`${name.padEnd(20)}${String(n).padStart(8)}`);
      }
      console.log(signInCounts(read.rows));
      console.log(`${read.figures.length} figures to compare. Dry run: nothing was written.`);
      return;
    }

    await copy(read.rows);
    const report = verify({ tables, figures: read.figures }, await readTarget(target));
    console.log(formatReport(report));
    if (!report.ok) throw new Refusal('Do not switch to this database.');
    // One statement list is one transaction.
    await target.query(`
      CREATE SCHEMA supabase_copy;
      CREATE TABLE supabase_copy.finished (finished_at timestamptz NOT NULL DEFAULT now());
      INSERT INTO supabase_copy.finished DEFAULT VALUES`);
  } finally {
    await Promise.allSettled([source.end(), target.end()]);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  // Only the message: the error itself may carry the address it was given.
  const message = error instanceof Error ? error.message || error.code : 'unknown error';
  console.error(redact(String(message), [SUPABASE_DB_URL, DATABASE_URL]));
  process.exitCode = 1;
}

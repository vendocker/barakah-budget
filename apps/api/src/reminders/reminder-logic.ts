// Ports the decisions and messages of dev-taki's supabase/functions/send-reminders/logic.ts.

/** Someone to remind now. Carries no amounts or ledger content. */
export interface DueRow {
  userId: string;
  email: string | null;
  locale: string;
  /** They added an expense or a plan item in the last 24 hours. */
  loggedRecently: boolean;
  wantEmail: boolean;
  wantPush: boolean;
  /** Their own date, YYYY-MM-DD. */
  localDate: string;
}

export interface Message {
  title: string;
  body: string;
}

// The reminder never carries amounts or ledger content: only whether anything was added.
const COPY = {
  bn: {
    title: 'বারাকাহ বাজেট',
    logged: 'আজ আর কিছু যোগ করার আছে?',
    empty: 'আজ এখনো কিছু যোগ করা হয়নি।',
  },
  en: {
    title: 'Barakah Budget',
    logged: 'Anything else to add today?',
    empty: 'Nothing has been added today.',
  },
};

export function reminderMessage(locale: string, loggedRecently: boolean): Message {
  const copy = COPY[locale === 'en' ? 'en' : 'bn'];
  return { title: copy.title, body: loggedRecently ? copy.logged : copy.empty };
}

export type Channel = 'email' | 'push';

/** The channels to try for someone. Email needs an address on file. */
export function channelsFor(row: Pick<DueRow, 'email' | 'wantEmail' | 'wantPush'>): Channel[] {
  const channels: Channel[] = [];
  if (row.wantEmail && row.email) channels.push('email');
  if (row.wantPush) channels.push('push');
  return channels;
}

export interface ChannelResult {
  channel: Channel;
  ok: boolean;
}

/**
 * A person is claimed before anything is sent, so the claim stays when at least one channel got
 * through or there was nothing to try (every channel off). It is released only when every attempted
 * channel failed, so that the next run retries.
 */
export function shouldRelease(attempted: ChannelResult[]): boolean {
  return attempted.length > 0 && attempted.every((r) => !r.ok);
}

/** Sends only for the run that won the claim; a lost claim means another run has this person. */
export function shouldSend(claimed: boolean | null | undefined): boolean {
  return claimed === true;
}

/** Web push answers 404 or 410 once a subscription is gone for good. */
export function isGoneStatus(status: number | undefined): boolean {
  return status === 404 || status === 410;
}

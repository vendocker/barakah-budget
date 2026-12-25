import type { HouseholdRole } from '../../src/generated/prisma/client.js';

/** Sample people for development/staging only. Sign in with a link: it arrives in Mailpit. */
export const DEMO_USERS: ReadonlyArray<{
  email: string;
  displayName: string;
  role: HouseholdRole;
}> = [
  { email: 'demo@example.com', displayName: 'Demo', role: 'PARTNER' },
  { email: 'partner@example.com', displayName: 'Partner', role: 'PARTNER' },
  { email: 'viewer@example.com', displayName: 'Viewer', role: 'VIEWER' },
];

export const DEMO_HOUSEHOLD = { name: 'ডেমো সংসার', ownerEmail: 'demo@example.com' };

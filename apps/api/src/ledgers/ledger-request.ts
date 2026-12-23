import type { LedgerKind } from '@barakah/shared';
import type { AuthRequest } from '../auth/auth-request.js';

/** The ledger a request works on, as LedgerAccessGuard found it for the caller. */
export interface RequestLedger {
  id: string;
  kind: LedgerKind;
  householdId: string | null;
  canWrite: boolean;
}

export interface LedgerRequest extends AuthRequest {
  method: string;
  params: Record<string, string | undefined>;
  ledger?: RequestLedger;
}

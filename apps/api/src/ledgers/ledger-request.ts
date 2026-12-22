import type { AuthRequest } from '../auth/auth-request.js';

export interface LedgerContext {
  id: string;
  role: 'OWNER' | 'MEMBER';
  currencyCode: string;
}

export interface LedgerRequest extends AuthRequest {
  params: Record<string, string | undefined>;
  ledger?: LedgerContext;
}

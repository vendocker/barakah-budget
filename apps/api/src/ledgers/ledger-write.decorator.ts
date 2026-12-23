import { SetMetadata } from '@nestjs/common';

export const LEDGER_WRITE = 'ledgerWrite';

/** The route changes the ledger: LedgerAccessGuard answers 403 to someone who may only view it. */
export const LedgerWrite = () => SetMetadata(LEDGER_WRITE, true);

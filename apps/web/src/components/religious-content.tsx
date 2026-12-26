'use client';

import { createContext, type ReactNode, useContext } from 'react';

const ReligiousContent = createContext(false);

/** Says whether the server shows religious content (`RELIGIOUS_CONTENT_ENABLED`). */
export function ReligiousContentProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return <ReligiousContent value={enabled}>{children}</ReligiousContent>;
}

/**
 * Whether to show citations and what rests on them. Off without a provider: a scholar reviews them
 * first (docs/islamic-principles.md, section 4).
 */
export const useReligiousContent = () => useContext(ReligiousContent);

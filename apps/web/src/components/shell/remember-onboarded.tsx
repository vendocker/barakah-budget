'use client';

import { useEffect } from 'react';
import { onboardedCookieString } from '../../lib/household';

/** Someone who has had a household is past onboarding, also after leaving or being removed. */
export function RememberOnboarded() {
  useEffect(() => {
    document.cookie = onboardedCookieString({ secure: window.location.protocol === 'https:' });
  }, []);
  return null;
}

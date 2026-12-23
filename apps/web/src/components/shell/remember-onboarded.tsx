'use client';

import { useEffect } from 'react';
import { ONBOARDED_COOKIE, onboardedCookieString } from '../../lib/household';

/** Someone who has had a household is past onboarding, also after leaving or being removed. */
export function RememberOnboarded() {
  useEffect(() => {
    // Rewriting it here would shorten its life: Safari keeps cookies set by a script for 7 days.
    if (document.cookie.includes(`${ONBOARDED_COOKIE}=`)) return;
    document.cookie = onboardedCookieString({ secure: window.location.protocol === 'https:' });
  }, []);
  return null;
}

import { redirect } from 'next/navigation';
import { getOnboarded, getSelectedHousehold, getSignedInLedgers } from '../lib/ledger-data';
import { homeTarget } from '../lib/ledgers';

/** No screen of its own: the landing page is `apps/site`. */
export default async function HomePage() {
  const ledgers = await getSignedInLedgers();
  if (!ledgers) redirect('/signin');
  const [selected, onboarded] = await Promise.all([getSelectedHousehold(), getOnboarded()]);
  redirect(homeTarget(ledgers, selected, onboarded));
}

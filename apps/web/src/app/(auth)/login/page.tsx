import { permanentRedirect } from 'next/navigation';

/** The old address of the sign-in page. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of [value ?? []].flat()) query.append(key, v);
  }
  permanentRedirect(query.size ? `/signin?${query}` : '/signin');
}

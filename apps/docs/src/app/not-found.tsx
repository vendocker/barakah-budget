import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-20">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-4">The page you are looking for does not exist.</p>
      <Link className="mt-6 inline-block underline" href="/">
        Back to documentation
      </Link>
    </main>
  );
}

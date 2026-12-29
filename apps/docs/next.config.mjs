import { createMDX } from 'fumadocs-mdx/next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const withMDX = createMDX();
const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default withMDX({
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  transpilePackages: ['@barakah/shared', '@barakah/ui'],
  poweredByHeader: false,
  // Leave experimental.turbopackPluginRuntimeStrategy at its default (child processes). In Next.js 16.5
  // 'workerThreads' can hand Markdown to the PostCSS worker and CSS to the MDX one, which fails the
  // build at random. Fixed upstream only after 16.5: https://github.com/vercel/next.js/pull/103030
});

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
  experimental: { turbopackPluginRuntimeStrategy: 'workerThreads' },
});

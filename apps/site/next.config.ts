import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  transpilePackages: ['@barakah/shared', '@barakah/ui'],
  poweredByHeader: false,
  experimental: { cpus: 1, turbopackPluginRuntimeStrategy: 'workerThreads' },
};

export default nextConfig;

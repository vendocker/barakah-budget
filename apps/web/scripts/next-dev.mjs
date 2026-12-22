// Starts `next dev` on the PORT from .env.local (Next.js ignores PORT in .env files).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const port = process.env.PORT ?? '3000';
const child = spawn('npx', ['--no', '--', 'next', 'dev', '--port', port], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
child.on('exit', (code) => process.exit(code ?? 0));

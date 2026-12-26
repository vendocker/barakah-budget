import { access, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const DEFAULT_WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function readRequired(file, label) {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') throw new Error(`Required ${label} is missing: ${file}`);
    throw error;
  }
}

async function readOptional(file) {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const entryPath = path.join(directory, entry.name);
      return entry.isDirectory() ? listFiles(entryPath) : [entryPath];
    }),
  );
  return nested.flat();
}

export async function buildServiceWorker(webRoot = DEFAULT_WEB_ROOT) {
  const buildIdPath = path.join(webRoot, '.next/BUILD_ID');
  const sourcePath = path.join(webRoot, 'public/sw.js');
  const outputPath = path.join(webRoot, '.next/static/sw.js');
  const buildManifestPath = path.join(webRoot, '.next/build-manifest.json');
  const appBuildManifestPath = path.join(webRoot, '.next/app-build-manifest.json');
  const strategyPath = path.join(webRoot, 'src/lib/sw-strategy.ts');

  const [rawBuildId, workerSource, strategySource, buildManifest, appBuildManifest] =
    await Promise.all([
      readRequired(buildIdPath, 'Next.js build ID (.next/BUILD_ID)'),
      readRequired(sourcePath, 'service worker source (public/sw.js)'),
      readRequired(strategyPath, 'strategy source (src/lib/sw-strategy.ts)'),
      readRequired(buildManifestPath, 'Next.js build manifest (.next/build-manifest.json)'),
      readOptional(appBuildManifestPath),
    ]);
  const buildId = rawBuildId.trim();
  if (!buildId) throw new Error(`Next.js build ID is empty: ${buildIdPath}`);

  const runtimeMatch = workerSource.match(
    /\/\* PWA_PRODUCTION_RUNTIME_BEGIN\r?\n([\s\S]*?)\r?\nPWA_PRODUCTION_RUNTIME_END \*\//,
  );
  if (!runtimeMatch) {
    throw new Error(
      `Production runtime markers are missing from service worker source: ${sourcePath}`,
    );
  }
  const pushWorkerSource = workerSource.replace(runtimeMatch[0], '').trimEnd();

  const strategy = ts
    .transpileModule(strategySource, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    })
    .outputText.replace(/^export\s+/gm, '')
    .trim();

  const assetPaths = new Set(['/offline']);
  for (const manifestSource of [buildManifest, appBuildManifest].filter(Boolean)) {
    const manifest = JSON.parse(manifestSource);
    const collect = (value) => {
      if (typeof value === 'string' && value.startsWith('/_next/static/')) assetPaths.add(value);
      else if (typeof value === 'string' && value.startsWith('static/')) {
        assetPaths.add(`/_next/${value}`);
      } else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') Object.values(value).forEach(collect);
    };
    collect(manifest);
  }
  const staticDirectory = path.join(webRoot, '.next/static');
  for (const assetPath of await listFiles(staticDirectory)) {
    const relativePath = path
      .relative(path.join(webRoot, '.next'), assetPath)
      .replaceAll('\\', '/');
    if (relativePath === 'static/sw.js') continue;
    assetPaths.add(`/_next/${relativePath}`);
  }
  for (const assetUrl of assetPaths) {
    if (assetUrl === '/offline') continue;
    const assetPath = path.join(webRoot, '.next', assetUrl.replace(/^\/_next\//, ''));
    try {
      await access(assetPath);
    } catch {
      throw new Error(`Next.js precache asset is missing: ${assetUrl}`);
    }
  }

  const output = [
    pushWorkerSource,
    `const BUILD_ID = ${JSON.stringify(buildId)};`,
    `const STATIC_CACHE = ${JSON.stringify(`barakah-static-${buildId}`)};`,
    `const PAGES_CACHE = ${JSON.stringify(`barakah-pages-${buildId}`)};`,
    `const PRECACHE_URLS = ${JSON.stringify([...assetPaths].sort())};`,
    strategy,
    runtimeMatch[1].trim(),
  ].join('\n');

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${output}\n`);
  return { buildId, outputPath };
}

function webRootFromArgs(args) {
  const flagIndex = args.indexOf('--web-root');
  if (flagIndex === -1) return DEFAULT_WEB_ROOT;
  const root = args[flagIndex + 1];
  if (!root) throw new Error('--web-root requires a directory path');
  return path.resolve(root);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const { buildId, outputPath } = await buildServiceWorker(
      webRootFromArgs(process.argv.slice(2)),
    );
    console.log(`Generated ${outputPath} for Next.js build ${buildId}`);
  } catch (error) {
    console.error(`build-sw: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

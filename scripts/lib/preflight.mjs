/** Pure version checks used by `pnpm run setup`. Builtins only: runs before `pnpm install`. */

/** @param {string} text contents of .nvmrc */
export function parseNvmrc(text) {
  const m = /(\d+)/.exec(text.trim());
  if (!m) throw new Error(`Cannot read a Node version from .nvmrc: ${JSON.stringify(text)}`);
  return Number(m[1]);
}

function majorOf(version) {
  return Number(/(\d+)/.exec(String(version))?.[1] ?? NaN);
}

function nodeInstallHint(major, platform = process.platform) {
  if (platform === 'win32') {
    return `Install Node ${major}: \`winget install CoreyButler.NVMforWindows\`, then \`nvm install ${major}\` and \`nvm use ${major}\` (or download from https://nodejs.org).`;
  }
  return `Install Node ${major}: \`fnm install ${major} && fnm use ${major}\` or \`nvm install ${major} && nvm use ${major}\`.`;
}

/**
 * @param {string} actualVersion e.g. process.version
 * @param {number} requiredMajor from .nvmrc
 * @returns {{ ok: boolean, message?: string }}
 */
export function checkNode(actualVersion, requiredMajor) {
  if (majorOf(actualVersion) === requiredMajor) return { ok: true };
  return {
    ok: false,
    message: `Node ${requiredMajor}.x is required, found ${actualVersion}. ${nodeInstallHint(requiredMajor)}`,
  };
}

/**
 * @param {string} actual output of `pnpm --version`
 * @param {string} packageManagerField e.g. "pnpm@10.34.10"
 */
export function checkPnpm(actual, packageManagerField) {
  const wanted = packageManagerField.replace(/^pnpm@/, '');
  if (majorOf(actual) === majorOf(wanted)) return { ok: true };
  return {
    ok: false,
    message: `pnpm ${wanted} is required, found ${actual}. Run \`corepack enable\` (as administrator on Windows), or use \`corepack pnpm\`.`,
  };
}

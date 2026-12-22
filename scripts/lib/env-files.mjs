/** .env helpers. `mergeEnv` never changes a value a developer already has. Builtins only. */

const LINE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/;

function unquote(v) {
  return /^(['"]).*\1$/.test(v) ? v.slice(1, -1) : v;
}

/** @param {string} text @returns {Map<string, string>} */
export function parseEnvFile(text) {
  const out = new Map();
  for (const raw of text.split(/\r?\n/)) {
    if (/^\s*(#|$)/.test(raw)) continue;
    const m = LINE.exec(raw);
    if (m) out.set(m[1], unquote(m[2]));
  }
  return out;
}

/**
 * @param {string | null} existingText current file, or null when it does not exist
 * @param {string} exampleText the committed .env.example
 * @param {Record<string, string>} overrides values computed by setup (ports, database URLs)
 * @returns {{ text: string, addedKeys: string[] }}
 */
export function mergeEnv(existingText, exampleText, overrides) {
  const example = parseEnvFile(exampleText);
  if (existingText === null) {
    const addedKeys = [];
    const lines = exampleText.split(/\r?\n/).map((raw) => {
      const m = LINE.exec(raw);
      if (!m || /^\s*#/.test(raw)) return raw;
      addedKeys.push(m[1]);
      return m[1] in overrides ? `${m[1]}=${overrides[m[1]]}` : raw;
    });
    let text = lines.join('\n');
    for (const [k, v] of Object.entries(overrides)) {
      if (!example.has(k)) {
        text = `${text.replace(/\n*$/, '\n')}${k}=${v}\n`;
        addedKeys.push(k);
      }
    }
    return { text: text.endsWith('\n') ? text : `${text}\n`, addedKeys };
  }

  const existing = parseEnvFile(existingText);
  const addedKeys = [];
  let text = existingText;
  const append = (k, v) => {
    if (text.length && !text.endsWith('\n')) text += '\n';
    text += `${k}=${v}\n`;
    addedKeys.push(k);
  };
  for (const [k, v] of example) if (!existing.has(k)) append(k, overrides[k] ?? v);
  for (const [k, v] of Object.entries(overrides)) {
    if (!existing.has(k) && !example.has(k)) append(k, v);
  }
  return { text, addedKeys };
}

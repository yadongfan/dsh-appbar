import fs from 'node:fs';
import path from 'node:path';

function sourceFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (/\.(jsx?|mjs)$/.test(entry.name) && entry.name !== 'locale-check.js') files.push(full);
  }
  return files;
}

/** Cross-check UI dictionary keys and every static t('key') call in client sources. */
export function findMissingKeys(zh, en, sourceDir) {
  const problems = [];
  const zhKeys = Object.keys(zh);
  const enKeys = Object.keys(en);
  for (const key of zhKeys) if (!(key in en)) problems.push(`en is missing "${key}"`);
  for (const key of enKeys) if (!(key in zh)) problems.push(`zh is missing "${key}"`);
  for (const file of sourceFiles(sourceDir)) {
    const text = fs.readFileSync(file, 'utf8');
    const re = /\bt\(\s*['"]([A-Za-z0-9_]+)['"]/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      const key = match[1];
      if (!(key in zh)) problems.push(`${path.relative(sourceDir, file)} references missing zh key "${key}"`);
      if (!(key in en)) problems.push(`${path.relative(sourceDir, file)} references missing en key "${key}"`);
    }
  }
  return problems;
}

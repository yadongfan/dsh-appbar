import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

for (const file of ['index.js', 'client.js', 'src/host/state.js', 'src/client/model.js']) {
  execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'inherit' });
}

const required = [
  'index.js',
  'src/host/state.js',
  'src/client/model.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'locale/zh.json',
  'locale/en.json',
  'README.md',
];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`missing packaged file: ${file}`);
}
if (!Array.isArray(pkg.files) || !pkg.files.includes('src')) {
  throw new Error('package.json files must include src for the Host runtime modules');
}
for (const key of ['bundle', 'client']) {
  if (!pkg.dsh || !pkg.dsh[key]) throw new Error(`package.json missing dsh.${key}`);
}
if (pkg.dsh.client.platform !== 'web') throw new Error('dsh.client.platform must be web');
if (!pkg.dsh.client.inject?.includes('@deepseek-ai/dsh-client-ui-sidebar')) throw new Error('client inject must include ui-sidebar');

// The package name is the plugin row name and the browser module id; a stale
// copy in the patch or the built client would make DSH fail to load the plugin.
const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
if (!patch.includes(`name: '${pkg.name}'`)) throw new Error('cordis.patch.yml plugin name must match package.json name');
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
if (!client.includes(`id: '${pkg.name}'`)) throw new Error('client.js module id must match package.json name; run npm run build:client');

const zh = JSON.parse(fs.readFileSync(path.join(root, 'locale/zh.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(root, 'locale/en.json'), 'utf8'));
for (const locale of [zh, en]) {
  if (!locale.meta?.title || !locale.meta?.description) throw new Error('locale metadata needs meta.title and meta.description');
}

// Every t('key') in client sources must exist in both UI dictionaries.
const { zh: uiZh, en: uiEn } = await import('../src/client/locales.js');
const { findMissingKeys } = await import('./locale-check.mjs');
const missing = findMissingKeys(uiZh, uiEn, path.join(root, 'src', 'client'));
if (missing.length > 0) throw new Error(`missing UI locale keys:\n${missing.join('\n')}`);
console.log('syntax, manifest, packaged files, and locale keys are valid.');

import { readdirSync, readFileSync } from 'node:fs';
import en from '../src/i18n/locales/en.ts';
import ar from '../src/i18n/locales/ar.ts';

function keys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) => {
    const label = prefix + key;
    if (typeof value === 'string') return value.trim() ? [label] : [];
    return keys(value, label + '.');
  });
}

const enKeys = new Set(keys(en)), arKeys = new Set(keys(ar));
const missing = new Set();
for (const k of enKeys) if (!arKeys.has(k)) missing.add('ar ' + k);
for (const k of arKeys) if (!enKeys.has(k)) missing.add('en ' + k);
for (const file of readdirSync('src', { recursive: true })) {
  if (!/\.tsx?$/.test(file)) continue;
  const source = readFileSync('src/' + file, 'utf8');
  for (const [, key] of source.matchAll(/\bt\(\s*['"]([\w.-]+)['"]\s*[,)]/g)) {
    if (!enKeys.has(key) && !enKeys.has(key + '_other')) missing.add(file + ' ' + key);
  }
}
if (missing.size) {
  console.error('Missing translations\n' + [...missing].join('\n'));
  process.exitCode = 1;
} else console.log('Matched', enKeys.size, 'Arabic and English strings. Literal translation calls checked.');

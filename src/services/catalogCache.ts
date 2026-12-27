import { db } from './firebase';

// Only public catalog projections are cached. Keep galleries and customer data out.
const ttl = 120_000;
const maxChars = 750_000;
type Entry = { until: number; value: unknown };
const entries = new Map<string, Entry>();
const pending = new Map<string, Promise<unknown>>();
const namespace = () => 'nevera:catalog:v1:' + db.app.options.projectId;
let generation = 0;

function reset() {
  generation++;
  entries.clear();
  pending.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === namespace() && !event.newValue) reset();
  });
}

export function invalidateCatalog() {
  reset();
  if (typeof window === 'undefined') return;
  try { localStorage.removeItem(namespace()); } catch { /* Storage may be disabled. */ }
}

function read(key: string) {
  const now = Date.now();
  const entry = entries.get(key);
  if (entry && entry.until > now) return entry;
  if (typeof window === 'undefined') return;
  try {
    const saved: [string, Entry][] = JSON.parse(localStorage.getItem(namespace()) || '[]');
    for (const [name, item] of saved) {
      if (item.until > now && item.until <= now + ttl) entries.set(name, item);
    }
  } catch { /* Memory-only fallback. */ }
  const cached = entries.get(key);
  if (cached && cached.until > now) return cached;
}

export function peekCatalog<T>(key: string): T | undefined {
  return read(key)?.value as T | undefined;
}

function remember(key: string, value: unknown) {
  const now = Date.now();
  entries.delete(key);
  entries.set(key, { value, until: now + ttl });
  for (const [name, item] of entries) {
    if (item.until <= now || entries.size > 24) entries.delete(name);
  }
  if (typeof window === 'undefined') return;
  try {
    const saved: string[] = [];
    let size = 0;
    for (const pair of [...entries].reverse()) {
      const json = JSON.stringify(pair);
      if (size + json.length > maxChars) continue;
      saved.push(json);
      size += json.length;
    }
    localStorage.setItem(namespace(), '[' + saved.reverse().join(',') + ']');
  } catch { /* Browsing and checkout must work with full or blocked storage. */ }
}

export async function cachedCatalog<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cached = read(key);
  if (cached) return cached.value as T;
  const existing = pending.get(key);
  if (existing) return existing as Promise<T>;
  const current = generation;
  const request = load().then(value => {
    if (current === generation) remember(key, value);
    return value;
  }).finally(() => {
    if (current === generation) pending.delete(key);
  });
  pending.set(key, request);
  return request;
}

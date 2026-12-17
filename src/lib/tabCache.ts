// The last answer is kept for this browser tab, so a return visit paints at once and refreshes behind it.
const cacheKey = (name: string) => `shugarvibe-home:${name}`;

export function readCache<T>(name: string): T | undefined {
  try { return JSON.parse(sessionStorage.getItem(cacheKey(name)) ?? 'null') ?? undefined; } catch { return undefined; }
}

export function writeCache(name: string, value: unknown) {
  try { sessionStorage.setItem(cacheKey(name), JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

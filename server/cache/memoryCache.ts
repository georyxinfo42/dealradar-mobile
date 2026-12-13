import type { DealSearchInput, TravelDeal } from '../../src/types/deals';

export const DEFAULT_TTL_MS = 3 * 60 * 60 * 1000;
const BUDGET_BUCKET_HUF = 5_000;
const MAX_ENTRIES = 500;

export interface CachedDeals {
  deals: TravelDeal[];
  isLive: boolean;
}

interface CacheEntry {
  value: CachedDeals;
  expiresAt: number;
}

// Kept on globalThis so the cache survives dev-mode hot reloads.
const globalStore = globalThis as typeof globalThis & {
  __dealCache?: Map<string, CacheEntry>;
};
const store: Map<string, CacheEntry> = (globalStore.__dealCache ??= new Map());

/** Near-identical budgets (same 5000 HUF bucket) share a cache entry. */
export function dealCacheKey(input: DealSearchInput): string {
  const budgetBucket = Math.round(input.budgetHuf / BUDGET_BUCKET_HUF) * BUDGET_BUCKET_HUF;
  return [input.origin, input.region, input.duration, input.customNights ?? '', budgetBucket].join('|');
}

export function getCachedDeals(input: DealSearchInput): CachedDeals | null {
  const key = dealCacheKey(input);
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedDeals(
  input: DealSearchInput,
  value: CachedDeals,
  ttlMs: number = DEFAULT_TTL_MS,
): void {
  const now = Date.now();

  if (store.size >= MAX_ENTRIES) {
    for (const [key, entry] of store) {
      if (entry.expiresAt <= now) store.delete(key);
    }
    // Still full: drop the oldest insertion (Map preserves insertion order).
    if (store.size >= MAX_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
  }

  store.set(dealCacheKey(input), { value, expiresAt: now + ttlMs });
}

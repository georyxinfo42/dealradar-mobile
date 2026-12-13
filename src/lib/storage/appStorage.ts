import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import type { AirportCode, DealSearchInput, TravelDeal, TravelStyle } from '../../types/deals';
import type { Itinerary } from '../../types/itinerary';
import { airportCodeSchema, itinerarySchema, travelDealSchema, travelStyleSchema } from '../validation/schemas';
import { resolveTravelers } from '../travelers';

/**
 * Typed, versioned wrappers around AsyncStorage. Every read is validated and
 * falls back to an empty value, so corrupt or outdated data never crashes the app.
 */

const PREFIX = '@dealradar';
const KEYS = {
  savedDeals: `${PREFIX}/savedDeals/v1`,
  unlockedIndex: `${PREFIX}/unlockedItineraries/v1`,
  preferences: `${PREFIX}/preferences/v1`,
  purchases: `${PREFIX}/purchases/v1`,
} as const;
/** Each itinerary gets its own key so no single value grows past Android's per-row limit. */
const itineraryKey = (dealId: string) => `${PREFIX}/itinerary/v1:${dealId}`;
const SEARCH_CACHE_PREFIX = `${PREFIX}/searchCache/v1:`;

export const SEARCH_CACHE_TTL_MS = 60 * 60 * 1000;

async function readJson<T>(key: string, schema: z.ZodType<T>, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

// ---------------------------------------------------------------------------
// Saved deals
// ---------------------------------------------------------------------------

const savedDealSchema = z.object({ deal: travelDealSchema, savedAt: z.number() });
export type SavedDeal = z.infer<typeof savedDealSchema>;
const savedDealsSchema = z.array(savedDealSchema);

/** Saved deals, newest first. */
export function getSavedDeals(): Promise<SavedDeal[]> {
  return readJson(KEYS.savedDeals, savedDealsSchema, []);
}

/** Persists the full list; the caller owns ordering (used for optimistic UI updates). */
export function setSavedDeals(saved: readonly SavedDeal[]): Promise<void> {
  return writeJson(KEYS.savedDeals, saved);
}

export async function saveDeal(deal: TravelDeal): Promise<SavedDeal[]> {
  const current = await getSavedDeals();
  const next = [{ deal, savedAt: Date.now() }, ...current.filter((s) => s.deal.id !== deal.id)];
  await setSavedDeals(next);
  return next;
}

export async function removeSavedDeal(dealId: string): Promise<SavedDeal[]> {
  const next = (await getSavedDeals()).filter((s) => s.deal.id !== dealId);
  await setSavedDeals(next);
  return next;
}

// ---------------------------------------------------------------------------
// Unlocked itineraries
// ---------------------------------------------------------------------------

const unlockedEntrySchema = z.object({
  dealId: z.string(),
  /** Snapshot of the deal, so the itinerary stays reachable after the deal disappears from search. */
  deal: travelDealSchema,
  unlockedAt: z.number(),
  transactionId: z.string().optional(),
});
export type UnlockedEntry = z.infer<typeof unlockedEntrySchema>;
const unlockedIndexSchema = z.array(unlockedEntrySchema);

/** Index of unlocked itineraries (without the itinerary bodies), newest first. */
export function getUnlockedEntries(): Promise<UnlockedEntry[]> {
  return readJson(KEYS.unlockedIndex, unlockedIndexSchema, []);
}

export function getUnlockedItinerary(dealId: string): Promise<Itinerary | null> {
  return readJson<Itinerary | null>(itineraryKey(dealId), itinerarySchema, null);
}

export async function saveUnlockedItinerary(
  deal: TravelDeal,
  itinerary: Itinerary,
  transactionId?: string,
): Promise<UnlockedEntry[]> {
  // Body first: an index entry must never point at a missing itinerary.
  await writeJson(itineraryKey(deal.id), itinerary);
  const entry: UnlockedEntry = { dealId: deal.id, deal, unlockedAt: Date.now(), transactionId };
  const next = [entry, ...(await getUnlockedEntries()).filter((e) => e.dealId !== deal.id)];
  await writeJson(KEYS.unlockedIndex, next);
  return next;
}

// ---------------------------------------------------------------------------
// User preferences
// ---------------------------------------------------------------------------

const preferencesSchema = z.object({
  defaultOrigin: airportCodeSchema,
  lastBudgetHuf: z.number().int().positive().optional(),
  lastTravelers: z.number().int().min(1).max(9).optional(),
  // Defaults keep preferences stored by older app versions valid.
  travelStyle: travelStyleSchema.default('balanced'),
  hasCompletedOnboarding: z.boolean().default(false),
});
export type UserPreferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultOrigin: 'BUD',
  travelStyle: 'balanced',
  hasCompletedOnboarding: false,
};

export function getPreferences(): Promise<UserPreferences> {
  return readJson(KEYS.preferences, preferencesSchema, DEFAULT_PREFERENCES);
}

export async function updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
  const next = { ...(await getPreferences()), ...patch };
  await writeJson(KEYS.preferences, next);
  return next;
}

/** Restores factory preferences (onboarding shows again). Saved deals and purchases are untouched. */
export async function resetPreferences(): Promise<UserPreferences> {
  await writeJson(KEYS.preferences, DEFAULT_PREFERENCES);
  return DEFAULT_PREFERENCES;
}

export const setDefaultOrigin = (defaultOrigin: AirportCode) => updatePreferences({ defaultOrigin });
export const setLastBudget = (lastBudgetHuf: number) => updatePreferences({ lastBudgetHuf });
export const setTravelStyle = (travelStyle: TravelStyle) => updatePreferences({ travelStyle });

// ---------------------------------------------------------------------------
// Purchase receipts
// ---------------------------------------------------------------------------

/**
 * Written the moment a purchase succeeds, before the itinerary is fetched, so a
 * paid unlock is never lost (and never charged twice) if the app dies mid-flow.
 */
const purchaseRecordSchema = z.object({
  dealId: z.string().min(1),
  purchasedAt: z.number(),
  transactionId: z.string().optional(),
});
export type PurchaseRecord = z.infer<typeof purchaseRecordSchema>;
const purchaseRecordsSchema = z.array(purchaseRecordSchema);

export function getPurchaseRecords(): Promise<PurchaseRecord[]> {
  return readJson(KEYS.purchases, purchaseRecordsSchema, []);
}

export async function addPurchaseRecord(dealId: string, transactionId?: string): Promise<PurchaseRecord[]> {
  const record: PurchaseRecord = { dealId, purchasedAt: Date.now(), transactionId };
  const next = [record, ...(await getPurchaseRecords()).filter((r) => r.dealId !== dealId)];
  await writeJson(KEYS.purchases, next);
  return next;
}

// ---------------------------------------------------------------------------
// Search cache (1 hour TTL)
// ---------------------------------------------------------------------------

const cachedSearchSchema = z.object({
  storedAt: z.number(),
  deals: z.array(travelDealSchema),
  /** When the backend fetched the prices upstream (ISO 8601). */
  updatedAt: z.string().optional(),
});
export type CachedSearch = z.infer<typeof cachedSearchSchema>;

/**
 * Group size and countries are part of the key: live responses are priced and
 * filtered for them, and their flight links carry the passenger count.
 */
const searchCacheKey = (input: DealSearchInput) =>
  `${SEARCH_CACHE_PREFIX}${input.origin}|${input.region}|${input.duration}|${input.customNights ?? ''}|${input.budgetHuf}|${resolveTravelers(input)}|${(input.countries ?? []).join(',')}`;

/** Returns a cached response younger than the TTL, removing it if it has expired. */
export async function getCachedSearch(input: DealSearchInput, now = Date.now()): Promise<CachedSearch | null> {
  const key = searchCacheKey(input);
  const cached = await readJson<CachedSearch | null>(key, cachedSearchSchema, null);
  if (!cached) return null;
  if (now - cached.storedAt > SEARCH_CACHE_TTL_MS) {
    AsyncStorage.removeItem(key).catch(() => undefined);
    return null;
  }
  return cached;
}

export async function setCachedSearch(input: DealSearchInput, deals: TravelDeal[], updatedAt?: string): Promise<void> {
  try {
    const entry: CachedSearch = { storedAt: Date.now(), deals, ...(updatedAt ? { updatedAt } : {}) };
    await writeJson(searchCacheKey(input), entry);
  } catch {
    // Caching is best effort; a full disk must not break a search.
  }
}

/** Removes every cached search response; saved deals and itineraries are untouched. Returns the count removed. */
export async function clearSearchCache(): Promise<number> {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(SEARCH_CACHE_PREFIX));
  if (keys.length > 0) await AsyncStorage.multiRemove(keys);
  return keys.length;
}

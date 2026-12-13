import { REVENUECAT_API_KEY } from '../../config/api';
import type { TravelDeal } from '../../types/deals';
import { ITINERARY_PRICE_HUF } from '../../types/itinerary';
import { getUnlockedEntries } from '../storage/appStorage';

/** Store product (App Store Connect + Google Play Console), consumable: one purchase unlocks one itinerary. */
export const ITINERARY_PRODUCT_ID = 'dealradar_itinerary_2490';

export type PurchaseResult =
  | { status: 'success'; transactionId?: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export interface RestoreResult {
  /** Deal ids whose itineraries are available on this device after the restore. */
  dealIds: string[];
}

export interface PurchaseProvider {
  readonly mode: 'demo' | 'store';
  purchaseItinerary(deal: TravelDeal): Promise<PurchaseResult>;
  restorePurchases(): Promise<RestoreResult>;
}

async function localUnlockedIds(): Promise<string[]> {
  return (await getUnlockedEntries()).map((entry) => entry.dealId);
}

/** No real charge: used until a RevenueCat key is configured (dev builds, Expo Go, early releases). */
const demoProvider: PurchaseProvider = {
  mode: 'demo',
  async purchaseItinerary() {
    return { status: 'success' };
  },
  async restorePurchases() {
    return { dealIds: await localUnlockedIds() };
  },
};

/*
 * RevenueCat drop-in (requires a development build, not Expo Go):
 *
 *   npx expo install react-native-purchases
 *
 *   import Purchases, { PURCHASES_ERROR_CODE } from 'react-native-purchases';
 *
 *   const storeProvider: PurchaseProvider = {
 *     mode: 'store',
 *     async purchaseItinerary() {
 *       try {
 *         const [product] = await Purchases.getProducts([ITINERARY_PRODUCT_ID]);
 *         if (!product) return { status: 'error', message: 'A termék most nem érhető el.' };
 *         const { transaction } = await Purchases.purchaseStoreProduct(product);
 *         return { status: 'success', transactionId: transaction.transactionIdentifier };
 *       } catch (e: any) {
 *         if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { status: 'cancelled' };
 *         return { status: 'error', message: 'A vásárlás nem sikerült. Próbáld újra.' };
 *       }
 *     },
 *     async restorePurchases() {
 *       await Purchases.restorePurchases();
 *       // Consumables are not restored by the stores themselves: re-download the
 *       // user's itineraries from the backend here, keyed by the RevenueCat app user id.
 *       return { dealIds: await localUnlockedIds() };
 *     },
 *   };
 *
 * Then call `Purchases.configure({ apiKey: REVENUECAT_API_KEY })` once in
 * `initPurchases()` and return `storeProvider` from `getProvider()`.
 */

let initialized = false;

/** Call once at app start; safe to call repeatedly. */
export function initPurchases(): void {
  if (initialized) return;
  initialized = true;
  // With react-native-purchases installed: if (REVENUECAT_API_KEY) Purchases.configure({ apiKey: REVENUECAT_API_KEY });
}

function getProvider(): PurchaseProvider {
  // Return storeProvider here once react-native-purchases is wired in and REVENUECAT_API_KEY is set.
  return demoProvider;
}

export const purchaseService = {
  productId: ITINERARY_PRODUCT_ID,
  priceHuf: ITINERARY_PRICE_HUF,
  get mode() {
    return getProvider().mode;
  },
  /** True when a RevenueCat key is present, even if the SDK is not wired in yet. */
  isStoreConfigured: REVENUECAT_API_KEY !== null,
  purchaseItinerary: (deal: TravelDeal) => getProvider().purchaseItinerary(deal),
  restorePurchases: () => getProvider().restorePurchases(),
};

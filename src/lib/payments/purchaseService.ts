import { REVENUECAT_API_KEY } from '../../config/api';
import { ITINERARY_PRICE_HUF } from '../../types/itinerary';
import { addPurchaseRecord, getPurchaseRecords, getUnlockedEntries } from '../storage/appStorage';

/**
 * In-app purchases for paid itineraries.
 *
 * Two providers sit behind one API:
 *  - preview: no charge, every unlock succeeds. Used automatically when
 *    react-native-purchases is not installed/registered, no RevenueCat key is
 *    set, or the SDK fails to start (e.g. Expo Go has no native module).
 *  - store: real purchases through RevenueCat.
 *
 * react-native-purchases is NOT a dependency yet, so the app always runs in
 * preview mode today. unlockItinerary() and restorePurchases() never throw or
 * reject in either mode, so Expo Go and key-less builds are safe.
 *
 * Going live (needs a development or store build, not Expo Go):
 *   1. npx expo install react-native-purchases
 *   2. In App.tsx, uncomment the two lines above the initPurchases() call:
 *        import Purchases from 'react-native-purchases';
 *        registerPurchasesSdk(Purchases);
 *   3. Set the RevenueCat public SDK keys (Project settings > API keys):
 *        EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_...
 *        EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_...
 *      locally in .env, and for EAS builds as EAS environment variables
 *      (.env is gitignored, so EAS Build does not see it). Optional fallback
 *      for both platforms: EXPO_PUBLIC_REVENUECAT_API_KEY. See src/config/api.ts.
 *   4. In App Store Connect / Google Play Console, create the in-app product
 *      ITINERARY_PRODUCT_ID ("dealradar_itinerary_2490"), import it into
 *      RevenueCat, and, if a Pro unlock is offered, attach it to the
 *      entitlement PRO_ENTITLEMENT_ID ("pro_itinerary").
 */

/** Store product (App Store Connect + Google Play Console). */
export const ITINERARY_PRODUCT_ID = 'dealradar_itinerary_2490';

/**
 * RevenueCat entitlement. While it is active every itinerary unlocks without a
 * new charge (e.g. a non-consumable "Pro" product or a granted promo). A
 * consumable per-itinerary product never activates it on its own.
 */
export const PRO_ENTITLEMENT_ID = 'pro_itinerary';

export type PurchaseMode = 'preview' | 'store';

/** Why the app is in preview mode; null in store mode. */
export type PreviewReason = 'sdk-missing' | 'key-missing' | 'init-failed' | null;

export type PurchaseResult =
  | {
      status: 'success';
      transactionId?: string;
      /** True when the itinerary was already owned on this device (or via Pro): nothing was charged. */
      alreadyOwned?: boolean;
    }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export type RestoreResult =
  | {
      status: 'success';
      mode: PurchaseMode;
      /** Whether PRO_ENTITLEMENT_ID is active after the restore (always false in preview). */
      proActive: boolean;
      /** Deal ids whose itineraries are available on this device. */
      dealIds: string[];
    }
  | { status: 'error'; message: string };

interface PurchaseProvider {
  readonly mode: PurchaseMode;
  purchaseItinerary(dealId: string): Promise<PurchaseResult>;
  restorePurchases(): Promise<RestoreResult>;
}

// ---------------------------------------------------------------------------
// The slice of react-native-purchases this file uses. Kept local so the app
// compiles and bundles without the package installed.
// ---------------------------------------------------------------------------

interface RcCustomerInfo {
  entitlements: { active: Record<string, unknown> };
}

interface RcStoreProduct {
  identifier: string;
}

interface RcPurchasesSdk {
  configure(options: { apiKey: string }): void;
  getProducts(productIdentifiers: string[], type?: string): Promise<RcStoreProduct[]>;
  purchaseStoreProduct(product: RcStoreProduct): Promise<{
    customerInfo: RcCustomerInfo;
    transaction?: { transactionIdentifier?: string } | null;
  }>;
  restorePurchases(): Promise<RcCustomerInfo>;
  getCustomerInfo(): Promise<RcCustomerInfo>;
}

const isProActive = (info: RcCustomerInfo) => PRO_ENTITLEMENT_ID in info.entitlements.active;

const isUserCancelled = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { userCancelled?: unknown }).userCancelled === true;

/** Deal ids unlocked on this device: saved itineraries plus paid receipts whose body is not stored yet. */
async function localUnlockedIds(): Promise<string[]> {
  const [entries, receipts] = await Promise.all([getUnlockedEntries(), getPurchaseRecords()]);
  return [...new Set([...entries.map((e) => e.dealId), ...receipts.map((r) => r.dealId)])];
}

// ---------------------------------------------------------------------------
// Providers
// ---------------------------------------------------------------------------

const previewProvider: PurchaseProvider = {
  mode: 'preview',
  async purchaseItinerary() {
    return { status: 'success' };
  },
  async restorePurchases() {
    try {
      return { status: 'success', mode: 'preview', proActive: false, dealIds: await localUnlockedIds() };
    } catch {
      return { status: 'error', message: 'Nem sikerült beolvasni a feloldott útiterveket.' };
    }
  },
};

function createStoreProvider(sdk: RcPurchasesSdk): PurchaseProvider {
  return {
    mode: 'store',
    async purchaseItinerary() {
      try {
        if (isProActive(await sdk.getCustomerInfo())) return { status: 'success', alreadyOwned: true };

        // Per-itinerary purchases are in-app products, not subscriptions.
        const [product] = await sdk.getProducts([ITINERARY_PRODUCT_ID], 'NON_SUBSCRIPTION');
        if (!product) return { status: 'error', message: 'A termék most nem érhető el. Próbáld újra később.' };

        const { transaction } = await sdk.purchaseStoreProduct(product);
        return { status: 'success', transactionId: transaction?.transactionIdentifier };
      } catch (error) {
        if (isUserCancelled(error)) return { status: 'cancelled' };
        return { status: 'error', message: 'A vásárlás nem sikerült. Ellenőrizd az internetkapcsolatot, és próbáld újra.' };
      }
    },
    async restorePurchases() {
      try {
        const info = await sdk.restorePurchases();
        // The stores do not restore consumables: itineraries bought on another
        // device must come from the backend (keyed by the RevenueCat app user id).
        // Until that exists, report what this device already holds.
        return { status: 'success', mode: 'store', proActive: isProActive(info), dealIds: await localUnlockedIds() };
      } catch {
        return {
          status: 'error',
          message: 'Nem sikerült kapcsolódni az áruházhoz. Ellenőrizd az internetkapcsolatot, és próbáld újra.',
        };
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let registeredSdk: RcPurchasesSdk | null = null;
let provider: PurchaseProvider = previewProvider;
let previewReason: PreviewReason = 'sdk-missing';
let initialized = false;

/**
 * Hands the react-native-purchases default export to this service. Call it
 * before initPurchases(). Typed loosely so it accepts the real SDK class
 * without this file importing the package.
 */
export function registerPurchasesSdk(sdk: unknown): void {
  registeredSdk = sdk as RcPurchasesSdk;
}

/** Call once at app start; later calls do nothing. Never throws. */
export function initPurchases(): void {
  if (initialized) return;
  initialized = true;

  if (!registeredSdk) {
    previewReason = 'sdk-missing';
    return;
  }
  if (!REVENUECAT_API_KEY) {
    previewReason = 'key-missing';
    return;
  }
  try {
    registeredSdk.configure({ apiKey: REVENUECAT_API_KEY });
    provider = createStoreProvider(registeredSdk);
    previewReason = null;
  } catch (error) {
    // Typically Expo Go or a build without the native module: stay in preview.
    previewReason = 'init-failed';
    if (__DEV__) console.warn('[purchases] RevenueCat failed to start, using preview mode', error);
  }
}

/** True when the itinerary for `dealId` is already paid for on this device. Never throws. */
export async function isItineraryUnlocked(dealId: string): Promise<boolean> {
  try {
    return (await localUnlockedIds()).includes(dealId);
  } catch {
    return false;
  }
}

/**
 * Charges for one itinerary (or succeeds for free in preview mode). An itinerary
 * this device already owns is never charged again. On success the receipt is
 * persisted right away; the caller then fetches and stores the itinerary body.
 */
export async function unlockItinerary(dealId: string): Promise<PurchaseResult> {
  initPurchases(); // No-op after the first call; covers callers that run before App.tsx.
  if (await isItineraryUnlocked(dealId)) return { status: 'success', alreadyOwned: true };

  let result: PurchaseResult;
  try {
    result = await provider.purchaseItinerary(dealId);
  } catch {
    // Providers catch their own errors; this guards against an SDK that throws synchronously.
    return { status: 'error', message: 'A vásárlás nem sikerült. Próbáld újra később.' };
  }
  if (result.status === 'success' && !result.alreadyOwned) {
    // Best effort: a failed write must not turn a completed payment into an error.
    await addPurchaseRecord(dealId, result.transactionId).catch(() => undefined);
  }
  return result;
}

/** Re-syncs with the store (store mode) and reports what is unlocked on this device. Never rejects. */
export async function restorePurchases(): Promise<RestoreResult> {
  initPurchases();
  try {
    return await provider.restorePurchases();
  } catch {
    return { status: 'error', message: 'Nem sikerült visszaállítani a vásárlásokat. Próbáld újra később.' };
  }
}

export const purchaseService = {
  productId: ITINERARY_PRODUCT_ID,
  entitlementId: PRO_ENTITLEMENT_ID,
  priceHuf: ITINERARY_PRICE_HUF,
  get mode(): PurchaseMode {
    return provider.mode;
  },
  get previewReason(): PreviewReason {
    return previewReason;
  },
  unlockItinerary,
  isItineraryUnlocked,
  restorePurchases,
};

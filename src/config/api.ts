/**
 * Runtime configuration read from EXPO_PUBLIC_ env vars. Expo inlines these at
 * build time, so they must be accessed as literal `process.env.EXPO_PUBLIC_*`
 * expressions and must never hold secrets.
 */

import { Platform } from 'react-native';

const trimmed = (value: string | undefined): string | null => value?.trim() || null;

/** Backend base URL without a trailing slash, or null when the app runs on mock data. */
export const API_BASE_URL: string | null = trimmed(process.env.EXPO_PUBLIC_API_URL)?.replace(/\/+$/, '') ?? null;

export const isApiConfigured = API_BASE_URL !== null;

const DEALS_PATH = '/api/deals';

/**
 * Live deals endpoint (`GET …/api/deals`). EXPO_PUBLIC_DEALS_API_URL may be the
 * backend base URL or the full endpoint; when empty, the general API URL is used.
 * Null means the app shows curated estimates only.
 */
export const DEALS_API_ENDPOINT: string | null = (() => {
  const base = trimmed(process.env.EXPO_PUBLIC_DEALS_API_URL)?.replace(/\/+$/, '') ?? API_BASE_URL;
  if (!base) return null;
  return base.endsWith(DEALS_PATH) ? base : `${base}${DEALS_PATH}`;
})();

export const isDealsApiConfigured = DEALS_API_ENDPOINT !== null;

export const API_TIMEOUT_MS = 10_000;

/**
 * RevenueCat public SDK key for the running platform (appl_… on iOS, goog_… on
 * Android). The shared EXPO_PUBLIC_REVENUECAT_API_KEY is a fallback for either.
 * In-app purchases stay in preview (demo) mode while this is null.
 */
const REVENUECAT_SHARED_KEY = trimmed(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY);
export const REVENUECAT_API_KEY: string | null =
  Platform.select({
    ios: trimmed(process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY),
    android: trimmed(process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY),
    default: null,
  }) ?? REVENUECAT_SHARED_KEY;

/**
 * Runtime configuration read from EXPO_PUBLIC_ env vars. Expo inlines these at
 * build time, so they must be accessed as literal `process.env.EXPO_PUBLIC_*`
 * expressions and must never hold secrets.
 */

const trimmed = (value: string | undefined): string | null => value?.trim() || null;

/** Backend base URL without a trailing slash, or null when the app runs on mock data. */
export const API_BASE_URL: string | null = trimmed(process.env.EXPO_PUBLIC_API_URL)?.replace(/\/+$/, '') ?? null;

export const isApiConfigured = API_BASE_URL !== null;

export const API_TIMEOUT_MS = 10_000;

/** RevenueCat public SDK key; in-app purchases stay in demo mode while this is unset. */
export const REVENUECAT_API_KEY: string | null = trimmed(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY);

/**
 * Affiliate configuration from EXPO_PUBLIC_ env vars. Expo inlines these at build
 * time only for literal `process.env.EXPO_PUBLIC_*` reads, so every variable is
 * spelled out below. They are public partner ids, never secrets.
 */

export type AffiliateKind = 'flight' | 'stay' | 'activity' | 'insurance' | 'esim';

const trimmed = (value: string | undefined): string | undefined => value?.trim() || undefined;

/** Partner marker appended to every outbound link (EXPO_PUBLIC_AFFILIATE_MARKER, or the legacy Travelpayouts name). */
export const AFFILIATE_MARKER: string | undefined =
  trimmed(process.env.EXPO_PUBLIC_AFFILIATE_MARKER) ?? trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_MARKER);

/**
 * Travelpayouts program ids (`p` from the dashboard's link generator). With one set,
 * links go through the tp.media redirect, which is what credits the commission.
 */
export const AFFILIATE_PROGRAM_IDS: Readonly<Record<AffiliateKind, string | undefined>> = {
  flight: trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_FLIGHT_PROGRAM_ID),
  stay: trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_STAY_PROGRAM_ID),
  activity: trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_ACTIVITY_PROGRAM_ID),
  insurance: trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_INSURANCE_PROGRAM_ID),
  esim: trimmed(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_ESIM_PROGRAM_ID),
};

/**
 * Optional full URL templates that replace the built-in search URLs, e.g. a partner's
 * own deep-link format. Placeholders (URL-encoded on fill): {origin} {destination}
 * {city} {country} {depart} {return} {checkin} {checkout} {nights} {marker}.
 * A template that contains {marker} is assumed to carry its own tracking.
 */
export const AFFILIATE_URL_TEMPLATES: Readonly<Record<AffiliateKind, string | undefined>> = {
  flight: trimmed(process.env.EXPO_PUBLIC_AFFILIATE_FLIGHT_URL),
  stay: trimmed(process.env.EXPO_PUBLIC_AFFILIATE_STAY_URL),
  activity: trimmed(process.env.EXPO_PUBLIC_AFFILIATE_ACTIVITY_URL),
  insurance: trimmed(process.env.EXPO_PUBLIC_AFFILIATE_INSURANCE_URL),
  esim: trimmed(process.env.EXPO_PUBLIC_AFFILIATE_ESIM_URL),
};

export const isAffiliateConfigured = AFFILIATE_MARKER !== undefined;

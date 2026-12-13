import type { AirportCode, TravelDeal } from '../../types/deals';
import { clampTravelers, resolveTravelers, roomsFor } from '../travelers';

/* ============================================================================
 * AFFILIATE CONFIGURATION — the only place partner ids and URLs are wired up.
 * ----------------------------------------------------------------------------
 * Set the values in `.env` (copy `.env.example`), or as EAS environment
 * variables for store builds. No UI code needs to change.
 *
 * 1. AFFILIATE_MARKER   Your partner id/marker, appended to every outbound link.
 * 2. PROGRAM_IDS        Travelpayouts program ids ("p" in the link generator).
 *                       When set for a kind, links go through the tp.media
 *                       redirect, which is what credits the commission.
 * 3. URL_TEMPLATES      Optional full partner deep-link templates that replace
 *                       the built-in search URL for a kind (see placeholders).
 *
 * With nothing set, buttons open plain public search pages (no tracking).
 *
 * Expo only inlines literal `process.env.EXPO_PUBLIC_*` reads, so every variable
 * is spelled out. These are public ids that ship inside the app — never secrets.
 * ========================================================================== */

export type AffiliateKind = 'flight' | 'stay' | 'activity' | 'insurance' | 'esim';

const env = (value: string | undefined): string | undefined => value?.trim() || undefined;

/** 1. Partner marker. EXPO_PUBLIC_TRAVELPAYOUTS_MARKER is read as a legacy fallback. */
export const AFFILIATE_MARKER: string | undefined =
  env(process.env.EXPO_PUBLIC_AFFILIATE_MARKER) ?? env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_MARKER);

/** 2. Travelpayouts program ids per kind. */
export const AFFILIATE_PROGRAM_IDS: Readonly<Record<AffiliateKind, string | undefined>> = {
  flight: env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_FLIGHT_PROGRAM_ID),
  stay: env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_STAY_PROGRAM_ID),
  activity: env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_ACTIVITY_PROGRAM_ID),
  insurance: env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_INSURANCE_PROGRAM_ID),
  esim: env(process.env.EXPO_PUBLIC_TRAVELPAYOUTS_ESIM_PROGRAM_ID),
};

/**
 * 3. Partner URL templates per kind. Placeholders, URL-encoded on fill:
 *    {origin} {destination} {city} {country} {depart} {return}
 *    {checkin} {checkout} {nights} {adults} {rooms} {marker}
 * A template containing {marker} carries its own tracking and is used as-is;
 * otherwise tracking is added like for the built-in URLs.
 */
export const AFFILIATE_URL_TEMPLATES: Readonly<Record<AffiliateKind, string | undefined>> = {
  flight: env(process.env.EXPO_PUBLIC_AFFILIATE_FLIGHT_URL),
  stay: env(process.env.EXPO_PUBLIC_AFFILIATE_STAY_URL),
  activity: env(process.env.EXPO_PUBLIC_AFFILIATE_ACTIVITY_URL),
  insurance: env(process.env.EXPO_PUBLIC_AFFILIATE_INSURANCE_URL),
  esim: env(process.env.EXPO_PUBLIC_AFFILIATE_ESIM_URL),
};

/** Built-in fallback partners, used when no template is configured for a kind. */
export const FALLBACK_PARTNERS: Readonly<Record<AffiliateKind, string>> = {
  flight: 'https://www.skyscanner.hu',
  stay: 'https://www.booking.com',
  activity: 'https://www.getyourguide.com',
  insurance: 'https://safetywing.com',
  esim: 'https://www.airalo.com',
};

export const isAffiliateConfigured = AFFILIATE_MARKER !== undefined;

/* ============================================================================
 * Link building — no configuration below this line.
 * ========================================================================== */

export type AffiliateTarget =
  | {
      kind: 'flight';
      origin: AirportCode;
      /** Destination IATA code. */
      airportCode: string;
      durationNights: number;
      /** Passengers (default 1). */
      travelers?: number;
      departDate?: Date;
      /** Upstream deep link (live data); used as the base URL when it is a safe https URL. */
      deepLink?: string;
    }
  | {
      kind: 'stay';
      destinationCity: string;
      destinationCountry?: string;
      durationNights: number;
      /** Guests (default 1); two share a room. */
      travelers?: number;
      checkIn?: Date;
    }
  | {
      kind: 'activity';
      destinationCity: string;
      destinationCountry?: string;
    }
  | {
      kind: 'insurance';
      destinationCountry?: string;
      durationNights: number;
      startDate?: Date;
    }
  | {
      kind: 'esim';
      destinationCountry: string;
    };

export interface AffiliateOptions {
  /** Overrides the configured marker (mainly for tests). */
  marker?: string;
}

const MAX_URL_LENGTH = 4096;

/**
 * True for absolute https URLs with a real host and no embedded credentials.
 * Every outbound link is checked with this before it reaches Linking.openURL.
 */
export function isSafeExternalUrl(value: string | undefined | null): value is string {
  if (!value || value.length > MAX_URL_LENGTH) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

const DEFAULT_LEAD_DAYS = 14;
const FRIDAY = 5;

/**
 * Default trip start: the first Friday at least two weeks out. Deals are
 * date-agnostic estimates, so this keeps flight and stay links in sync.
 */
export function defaultDepartureDate(now: Date = new Date()): Date {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + DEFAULT_LEAD_DAYS);
  date.setDate(date.getDate() + ((FRIDAY - date.getDay() + 7) % 7));
  return date;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in local time. */
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** YYMMDD, as Skyscanner expects in its path. */
const skyscannerDate = (d: Date) => `${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/** Airalo country page slugs, keyed by the Hungarian country names used in the dataset. */
const ESIM_COUNTRY_SLUGS: Readonly<Record<string, string>> = {
  Olaszország: 'italy',
  Albánia: 'albania',
  Görögország: 'greece',
  Spanyolország: 'spain',
  Portugália: 'portugal',
  Málta: 'malta',
  Horvátország: 'croatia',
  Ciprus: 'cyprus',
  Törökország: 'turkey',
  Grúzia: 'georgia',
  Franciaország: 'france',
  'Egyesült Királyság': 'united-kingdom',
  Hollandia: 'netherlands',
  'Egyesült Arab Emírségek': 'united-arab-emirates',
  Katar: 'qatar',
  Jordánia: 'jordan',
  Izrael: 'israel',
  Egyiptom: 'egypt',
  Omán: 'oman',
  Thaiföld: 'thailand',
  Indonézia: 'indonesia',
  Vietnám: 'vietnam',
  Malajzia: 'malaysia',
  'Srí Lanka': 'sri-lanka',
  Japán: 'japan',
  'Dél-Korea': 'south-korea',
  Kína: 'china',
  Szingapúr: 'singapore',
  Tajvan: 'taiwan',
  'Maldív-szigetek': 'maldives',
};

interface TemplateValues {
  origin?: string;
  destination?: string;
  city?: string;
  country?: string;
  depart?: string;
  return?: string;
  checkin?: string;
  checkout?: string;
  nights?: string;
  adults?: string;
  rooms?: string;
}

/** Placeholder values plus the built-in fallback URL for a target. */
function describe(target: AffiliateTarget): { values: TemplateValues; fallback: URL } {
  switch (target.kind) {
    case 'flight': {
      const depart = target.departDate ?? defaultDepartureDate();
      const back = addDays(depart, Math.max(1, target.durationNights));
      const values: TemplateValues = {
        origin: target.origin,
        destination: target.airportCode.trim().toUpperCase(),
        depart: isoDate(depart),
        return: isoDate(back),
        nights: String(target.durationNights),
        adults: String(clampTravelers(target.travelers ?? 1)),
      };
      if (isSafeExternalUrl(target.deepLink)) return { values, fallback: new URL(target.deepLink) };

      const origin = target.origin.toLowerCase();
      const dest = target.airportCode.trim().toLowerCase();
      const url = new URL(
        `${FALLBACK_PARTNERS.flight}/transport/flights/${origin}/${dest}/${skyscannerDate(depart)}/${skyscannerDate(back)}/`,
      );
      url.searchParams.set('adultsv2', values.adults ?? '1');
      url.searchParams.set('cabinclass', 'economy');
      url.searchParams.set('rtn', '1');
      url.searchParams.set('currency', 'HUF');
      url.searchParams.set('locale', 'hu-HU');
      url.searchParams.set('market', 'HU');
      return { values, fallback: url };
    }
    case 'stay': {
      const checkIn = target.checkIn ?? defaultDepartureDate();
      const checkOut = addDays(checkIn, Math.max(1, target.durationNights));
      const adults = String(clampTravelers(target.travelers ?? 1));
      const rooms = String(roomsFor(target.travelers ?? 1));
      const query = target.destinationCountry
        ? `${target.destinationCity}, ${target.destinationCountry}`
        : target.destinationCity;
      const url = new URL(`${FALLBACK_PARTNERS.stay}/searchresults.hu.html`);
      url.searchParams.set('ss', query);
      url.searchParams.set('checkin', isoDate(checkIn));
      url.searchParams.set('checkout', isoDate(checkOut));
      url.searchParams.set('group_adults', adults);
      url.searchParams.set('group_children', '0');
      url.searchParams.set('no_rooms', rooms);
      url.searchParams.set('selected_currency', 'HUF');
      url.searchParams.set('lang', 'hu');
      return {
        values: {
          city: target.destinationCity,
          country: target.destinationCountry,
          checkin: isoDate(checkIn),
          checkout: isoDate(checkOut),
          nights: String(target.durationNights),
          adults,
          rooms,
        },
        fallback: url,
      };
    }
    case 'activity': {
      const url = new URL(`${FALLBACK_PARTNERS.activity}/s/`);
      url.searchParams.set('q', target.destinationCity);
      url.searchParams.set('currency', 'HUF');
      return { values: { city: target.destinationCity, country: target.destinationCountry }, fallback: url };
    }
    case 'insurance': {
      const start = target.startDate ?? defaultDepartureDate();
      const end = addDays(start, Math.max(1, target.durationNights));
      return {
        values: {
          country: target.destinationCountry,
          depart: isoDate(start),
          return: isoDate(end),
          nights: String(target.durationNights),
        },
        fallback: new URL(`${FALLBACK_PARTNERS.insurance}/nomad-insurance`),
      };
    }
    case 'esim': {
      const slug = ESIM_COUNTRY_SLUGS[target.destinationCountry];
      return {
        values: { country: target.destinationCountry },
        fallback: new URL(slug ? `${FALLBACK_PARTNERS.esim}/${slug}-esim` : FALLBACK_PARTNERS.esim),
      };
    }
  }
}

function fillTemplate(template: string, values: TemplateValues, marker: string | undefined): URL | null {
  const filled = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = key === 'marker' ? marker : values[key as keyof TemplateValues];
    return encodeURIComponent(value ?? '');
  });
  // A malformed or non-https template must never break booking; fall back to the built-in URL.
  return isSafeExternalUrl(filled) ? new URL(filled) : null;
}

function withTracking(url: URL, kind: AffiliateKind, marker: string): string {
  const programId = AFFILIATE_PROGRAM_IDS[kind];
  if (programId) {
    const redirect = new URL('https://tp.media/r');
    redirect.searchParams.set('marker', marker);
    redirect.searchParams.set('p', programId);
    redirect.searchParams.set('u', url.toString());
    return redirect.toString();
  }
  url.searchParams.set('marker', marker);
  url.searchParams.set('utm_source', 'dealradar');
  url.searchParams.set('utm_medium', 'affiliate');
  url.searchParams.set('utm_campaign', kind);
  return url.toString();
}

/**
 * Central outbound link builder for flights, stays, activities, insurance and eSIM.
 * Uses a configured URL template when present, otherwise a pre-filled public search
 * URL (or the upstream flight deep link); adds partner tracking whenever a marker
 * is configured. Always returns a URL that passes `isSafeExternalUrl`.
 */
export function buildAffiliateUrl(target: AffiliateTarget, options: AffiliateOptions = {}): string {
  const marker = options.marker?.trim() || AFFILIATE_MARKER;
  const { values, fallback } = describe(target);

  const template = AFFILIATE_URL_TEMPLATES[target.kind];
  const templated = template ? fillTemplate(template, values, marker) : null;
  if (templated && template?.includes('{marker}')) return templated.toString();

  const url = templated ?? fallback;
  // Upstream deep links that already carry a marker are left untouched.
  const alreadyTracked = url.searchParams.has('marker');
  return marker && !alreadyTracked ? withTracking(url, target.kind, marker) : url.toString();
}

export type DealAffiliateLinks = Record<AffiliateKind, string>;

/** Local-midnight Date for a YYYY-MM-DD string; undefined when missing or invalid. */
export function parseIsoDay(value: string | undefined): Date | undefined {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

/** Upstream deep links only; generic search links (mock data, older saved deals) are rebuilt. */
function upstreamDeepLink(deal: TravelDeal): string | undefined {
  const isGenericSearch = /google\.com\/travel|skyscanner\.|tp\.media/i.test(deal.bookingUrl);
  return isGenericSearch ? undefined : deal.bookingUrl;
}

/** The monetized outbound link of one kind for a deal. */
export function buildDealAffiliateUrl(deal: TravelDeal, kind: AffiliateKind, options?: AffiliateOptions): string {
  switch (kind) {
    case 'flight':
      return buildAffiliateUrl(
        {
          kind,
          origin: deal.origin,
          airportCode: deal.airportCode,
          durationNights: deal.durationNights,
          travelers: resolveTravelers(deal),
          departDate: parseIsoDay(deal.departDate),
          deepLink: upstreamDeepLink(deal),
        },
        options,
      );
    case 'stay':
      return buildAffiliateUrl(
        {
          kind,
          destinationCity: deal.destinationCity,
          destinationCountry: deal.destinationCountry,
          durationNights: deal.durationNights,
          travelers: resolveTravelers(deal),
          checkIn: parseIsoDay(deal.departDate),
        },
        options,
      );
    case 'activity':
      return buildAffiliateUrl(
        { kind, destinationCity: deal.destinationCity, destinationCountry: deal.destinationCountry },
        options,
      );
    case 'insurance':
      return buildAffiliateUrl(
        {
          kind,
          destinationCountry: deal.destinationCountry,
          durationNights: deal.durationNights,
          startDate: parseIsoDay(deal.departDate),
        },
        options,
      );
    case 'esim':
      return buildAffiliateUrl({ kind, destinationCountry: deal.destinationCountry }, options);
  }
}

/** Every monetized outbound link for one deal. */
export function buildDealAffiliateLinks(deal: TravelDeal, options?: AffiliateOptions): DealAffiliateLinks {
  return {
    flight: buildDealAffiliateUrl(deal, 'flight', options),
    stay: buildDealAffiliateUrl(deal, 'stay', options),
    activity: buildDealAffiliateUrl(deal, 'activity', options),
    insurance: buildDealAffiliateUrl(deal, 'insurance', options),
    esim: buildDealAffiliateUrl(deal, 'esim', options),
  };
}

/** Flight link for a deal (kept for share text and other non-UI callers). */
export const dealFlightUrl = (deal: TravelDeal, options?: AffiliateOptions): string =>
  buildDealAffiliateUrl(deal, 'flight', options);

import type { AirportCode } from '../../types/deals';

export type AffiliateTarget =
  | {
      kind: 'flight';
      origin: AirportCode;
      /** Destination IATA code. */
      airportCode: string;
      durationNights: number;
      departDate?: Date;
    }
  | {
      kind: 'stay';
      destinationCity: string;
      destinationCountry?: string;
      durationNights: number;
      checkIn?: Date;
    };

export interface AffiliateOptions {
  /** Overrides EXPO_PUBLIC_TRAVELPAYOUTS_MARKER (mainly for tests). */
  marker?: string;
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

function flightSearchUrl(target: Extract<AffiliateTarget, { kind: 'flight' }>): URL {
  const depart = target.departDate ?? defaultDepartureDate();
  const back = addDays(depart, Math.max(1, target.durationNights));
  const origin = target.origin.toLowerCase();
  const dest = target.airportCode.trim().toLowerCase();

  const url = new URL(
    `https://www.skyscanner.hu/transport/flights/${origin}/${dest}/${skyscannerDate(depart)}/${skyscannerDate(back)}/`,
  );
  url.searchParams.set('adultsv2', '1');
  url.searchParams.set('cabinclass', 'economy');
  url.searchParams.set('rtn', '1');
  url.searchParams.set('currency', 'HUF');
  url.searchParams.set('locale', 'hu-HU');
  url.searchParams.set('market', 'HU');
  return url;
}

function staySearchUrl(target: Extract<AffiliateTarget, { kind: 'stay' }>): URL {
  const checkIn = target.checkIn ?? defaultDepartureDate();
  const checkOut = addDays(checkIn, Math.max(1, target.durationNights));
  const query = target.destinationCountry
    ? `${target.destinationCity}, ${target.destinationCountry}`
    : target.destinationCity;

  const url = new URL('https://www.booking.com/searchresults.hu.html');
  url.searchParams.set('ss', query);
  url.searchParams.set('checkin', isoDate(checkIn));
  url.searchParams.set('checkout', isoDate(checkOut));
  url.searchParams.set('group_adults', '1');
  url.searchParams.set('group_children', '0');
  url.searchParams.set('no_rooms', '1');
  url.searchParams.set('selected_currency', 'HUF');
  url.searchParams.set('lang', 'hu');
  return url;
}

/**
 * Travelpayouts program ids (the `p` value from the dashboard's link generator).
 * With one set, links go through the tp.media redirect, which is what credits
 * the commission; without it, the marker is only appended as a tracking param.
 * Read from EXPO_PUBLIC_ env vars, which Expo inlines into the app (they are public ids, not secrets).
 */
function programIdFor(kind: AffiliateTarget['kind']): string | undefined {
  const value =
    kind === 'flight'
      ? process.env.EXPO_PUBLIC_TRAVELPAYOUTS_FLIGHT_PROGRAM_ID
      : process.env.EXPO_PUBLIC_TRAVELPAYOUTS_STAY_PROGRAM_ID;
  return value?.trim() || undefined;
}

function withTracking(url: URL, kind: AffiliateTarget['kind'], marker: string): string {
  const programId = programIdFor(kind);
  if (programId) {
    const redirect = new URL('https://tp.media/r');
    redirect.searchParams.set('marker', marker);
    redirect.searchParams.set('p', programId);
    redirect.searchParams.set('u', url.toString());
    return redirect.toString();
  }
  url.searchParams.set('marker', marker);
  url.searchParams.set('utm_source', 'travelpayouts');
  url.searchParams.set('utm_medium', 'affiliate');
  return url.toString();
}

/**
 * Builds a pre-filled flight (Skyscanner) or accommodation (Booking.com) search
 * link. Adds affiliate tracking when EXPO_PUBLIC_TRAVELPAYOUTS_MARKER is set; otherwise
 * returns the clean direct search URL.
 */
export function buildAffiliateUrl(target: AffiliateTarget, options: AffiliateOptions = {}): string {
  const url = target.kind === 'flight' ? flightSearchUrl(target) : staySearchUrl(target);
  const marker = (options.marker ?? process.env.EXPO_PUBLIC_TRAVELPAYOUTS_MARKER)?.trim();
  return marker ? withTracking(url, target.kind, marker) : url.toString();
}

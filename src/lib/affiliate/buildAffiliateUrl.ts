import type { AirportCode, TravelDeal } from '../../types/deals';
import {
  AFFILIATE_MARKER,
  AFFILIATE_PROGRAM_IDS,
  AFFILIATE_URL_TEMPLATES,
  type AffiliateKind,
} from '../../config/affiliate';

export type { AffiliateKind };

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
}

/** Placeholder values plus the built-in fallback URL for a target. */
function describe(target: AffiliateTarget): { values: TemplateValues; fallback: URL } {
  switch (target.kind) {
    case 'flight': {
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
      return {
        values: {
          origin: target.origin,
          destination: target.airportCode.trim().toUpperCase(),
          depart: isoDate(depart),
          return: isoDate(back),
          nights: String(target.durationNights),
        },
        fallback: url,
      };
    }
    case 'stay': {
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
      return {
        values: {
          city: target.destinationCity,
          country: target.destinationCountry,
          checkin: isoDate(checkIn),
          checkout: isoDate(checkOut),
          nights: String(target.durationNights),
        },
        fallback: url,
      };
    }
    case 'activity': {
      const url = new URL('https://www.getyourguide.com/s/');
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
        fallback: new URL('https://safetywing.com/nomad-insurance'),
      };
    }
    case 'esim': {
      const slug = ESIM_COUNTRY_SLUGS[target.destinationCountry];
      return {
        values: { country: target.destinationCountry },
        fallback: new URL(slug ? `https://www.airalo.com/${slug}-esim` : 'https://www.airalo.com/'),
      };
    }
  }
}

function fillTemplate(template: string, values: TemplateValues, marker: string | undefined): URL | null {
  const filled = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = key === 'marker' ? marker : values[key as keyof TemplateValues];
    return encodeURIComponent(value ?? '');
  });
  try {
    return new URL(filled);
  } catch {
    // A malformed template must never break booking; fall back to the built-in URL.
    return null;
  }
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
 * URL; adds partner tracking whenever a marker is configured.
 */
export function buildAffiliateUrl(target: AffiliateTarget, options: AffiliateOptions = {}): string {
  const marker = options.marker?.trim() || AFFILIATE_MARKER;
  const { values, fallback } = describe(target);

  const template = AFFILIATE_URL_TEMPLATES[target.kind];
  const templated = template ? fillTemplate(template, values, marker) : null;
  if (templated && template?.includes('{marker}')) return templated.toString();

  const url = templated ?? fallback;
  return marker ? withTracking(url, target.kind, marker) : url.toString();
}

export interface DealAffiliateLinks {
  flight: string;
  stay: string;
  activity: string;
  insurance: string;
  esim: string;
}

/** Every monetized outbound link for one deal. */
export function buildDealAffiliateLinks(deal: TravelDeal, options?: AffiliateOptions): DealAffiliateLinks {
  return {
    flight: dealFlightUrl(deal, options),
    stay: buildAffiliateUrl(
      {
        kind: 'stay',
        destinationCity: deal.destinationCity,
        destinationCountry: deal.destinationCountry,
        durationNights: deal.durationNights,
      },
      options,
    ),
    activity: buildAffiliateUrl(
      { kind: 'activity', destinationCity: deal.destinationCity, destinationCountry: deal.destinationCountry },
      options,
    ),
    insurance: buildAffiliateUrl(
      { kind: 'insurance', destinationCountry: deal.destinationCountry, durationNights: deal.durationNights },
      options,
    ),
    esim: buildAffiliateUrl({ kind: 'esim', destinationCountry: deal.destinationCountry }, options),
  };
}

/**
 * Flight link for a deal: an upstream deep link (live data) is kept as-is; generic
 * search links (mock data, older saved deals) are rebuilt so they carry tracking.
 */
export function dealFlightUrl(deal: TravelDeal, options?: AffiliateOptions): string {
  const isGenericSearch = /google\.com\/travel|skyscanner\./i.test(deal.bookingUrl);
  if (deal.bookingUrl && !isGenericSearch) return deal.bookingUrl;
  return buildAffiliateUrl(
    { kind: 'flight', origin: deal.origin, airportCode: deal.airportCode, durationNights: deal.durationNights },
    options,
  );
}

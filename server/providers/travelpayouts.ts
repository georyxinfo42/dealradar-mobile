import { z } from 'zod';
import type { AirportCode } from '../../src/types/deals';
import { getCityCostEstimate } from '../../src/lib/data/cityCostEstimates';
import { TtlCache } from '../cache/ttlCache';

/**
 * Travelpayouts Flight Data API client (server only: the token must never reach the app).
 *
 * - GET /aviasales/v3/prices_for_dates: cheapest round trips per date seen by
 *   Aviasales users in the last 48 hours, with a ticket `link`.
 * - GET /v1/prices/cheap: cheapest cached round trip per destination.
 *
 * Prices are per passenger. Both are cached snapshots, not bookable quotes,
 * which is why results are cached here for an hour.
 */

const API_BASE = 'https://api.travelpayouts.com';
const AVIASALES_BASE = 'https://www.aviasales.com';
const UPSTREAM_TIMEOUT_MS = 8_000;
export const FARE_CACHE_TTL_MS = 60 * 60 * 1000;
/** prices_for_dates is queried per departure month: this one and the next few. */
const MONTHS_AHEAD = 3;
/** Fares departing sooner than this are skipped: too late to plan the stay. */
const MIN_LEAD_DAYS = 2;

/** Origins with live data; other origins (BTS) get curated estimates. */
export const LIVE_ORIGINS: readonly AirportCode[] = ['BUD', 'VIE'];
export const isLiveOrigin = (origin: AirportCode): boolean => LIVE_ORIGINS.includes(origin);

/**
 * Metropolitan city codes the API may return, mapped to the airport the
 * curated dataset uses for that city.
 */
const CITY_CODE_ALIASES: Readonly<Record<string, string>> = {
  ROM: 'FCO',
  LON: 'LTN',
  PAR: 'CDG',
  TYO: 'HND',
  SEL: 'ICN',
  SHA: 'PVG',
  BJS: 'PEK',
  TCI: 'TFS',
};

/** Environment variables (process.env or a plain object in tests). */
export type EnvVars = Readonly<Record<string, string | undefined>>;

export interface TravelpayoutsConfig {
  token: string;
  /** Partner marker added to every Aviasales link. */
  marker: string;
  /** Data source market (users whose searches fed the prices). */
  market: string;
}

export function readTravelpayoutsConfig(env: EnvVars = process.env): TravelpayoutsConfig | null {
  const token = env.TRAVELPAYOUTS_API_TOKEN?.trim();
  if (!token) return null;
  return {
    token,
    marker: env.TRAVELPAYOUTS_MARKER?.trim() || '821704',
    market: env.TRAVELPAYOUTS_MARKET?.trim().toLowerCase() || 'hu',
  };
}

/** One round-trip fare, normalized from either endpoint. */
export interface FlightFare {
  origin: AirportCode;
  /** Dataset airport code (key of the curated city estimates). */
  destination: string;
  /** IATA code (city or airport) as the API returned it, used in the Aviasales search path. */
  searchDestination: string;
  /** Per passenger, round trip, HUF. */
  priceHuf: number;
  /** YYYY-MM-DD, local date at the airport. */
  departDate: string;
  returnDate: string;
  nights: number;
  airline?: string;
  /** Stops on the outbound leg, when the API reports it. */
  transfers?: number;
  /** Aviasales ticket path from prices_for_dates, e.g. "/search/BUD0102BCN03021?t=…". */
  link?: string;
}

const isoDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}/);
const iata = z.string().regex(/^[A-Za-z]{3}$/);

const pricesForDatesItem = z.object({
  origin: iata,
  destination: iata,
  destination_airport: iata.optional(),
  price: z.number().positive(),
  airline: z.string().optional(),
  departure_at: isoDateTime,
  return_at: isoDateTime,
  transfers: z.number().int().nonnegative().optional(),
  link: z.string().optional(),
});

const pricesForDatesResponse = z.object({
  success: z.boolean(),
  data: z.array(z.unknown()).nullable().optional(),
});

const cheapItem = z.object({
  price: z.number().positive(),
  airline: z.string().optional(),
  departure_at: isoDateTime,
  return_at: isoDateTime,
  expires_at: z.string().optional(),
});

const cheapResponse = z.object({
  success: z.boolean(),
  data: z.record(z.string(), z.record(z.string(), z.unknown())).nullable().optional(),
});

const DAY_MS = 24 * 60 * 60 * 1000;

const dayOf = (isoDateTimeValue: string): string => isoDateTimeValue.slice(0, 10);

function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS);
}

function todayUtc(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** First code among the candidates that the curated dataset knows. */
function resolveDatasetCode(...candidates: (string | undefined)[]): string | undefined {
  for (const raw of candidates) {
    if (!raw) continue;
    const code = raw.toUpperCase();
    if (getCityCostEstimate(code)) return code;
    const alias = CITY_CODE_ALIASES[code];
    if (alias && getCityCostEstimate(alias)) return alias;
  }
  return undefined;
}

interface FareParts {
  origin: AirportCode;
  destinationCandidates: (string | undefined)[];
  searchDestination: string;
  priceHuf: number;
  departureAt: string;
  returnAt: string;
  airline?: string;
  transfers?: number;
  link?: string;
}

function toFare(parts: FareParts, now: number): FlightFare | null {
  const destination = resolveDatasetCode(...parts.destinationCandidates);
  if (!destination || destination === parts.origin) return null;

  const departDate = dayOf(parts.departureAt);
  const returnDate = dayOf(parts.returnAt);
  const nights = daysBetween(departDate, returnDate);
  if (!Number.isFinite(nights) || nights < 1) return null;
  if (daysBetween(todayUtc(now), departDate) < MIN_LEAD_DAYS) return null;

  return {
    origin: parts.origin,
    destination,
    searchDestination: parts.searchDestination.toUpperCase(),
    priceHuf: Math.round(parts.priceHuf),
    departDate,
    returnDate,
    nights,
    airline: parts.airline?.trim() || undefined,
    transfers: parts.transfers,
    link: parts.link,
  };
}

/** Parses a /aviasales/v3/prices_for_dates body; malformed items are skipped. */
export function parsePricesForDates(body: unknown, origin: AirportCode, now = Date.now()): FlightFare[] {
  const parsed = pricesForDatesResponse.safeParse(body);
  if (!parsed.success || !parsed.data.success || !parsed.data.data) return [];
  return parsed.data.data.flatMap((raw) => {
    const item = pricesForDatesItem.safeParse(raw);
    if (!item.success || item.data.origin.toUpperCase() !== origin) return [];
    const fare = toFare(
      {
        origin,
        destinationCandidates: [item.data.destination_airport, item.data.destination],
        searchDestination: item.data.destination,
        priceHuf: item.data.price,
        departureAt: item.data.departure_at,
        returnAt: item.data.return_at,
        airline: item.data.airline,
        transfers: item.data.transfers,
        link: item.data.link,
      },
      now,
    );
    return fare ? [fare] : [];
  });
}

/** Parses a /v1/prices/cheap body (`data[destination][n]`); expired or malformed prices are skipped. */
export function parseCheapPrices(body: unknown, origin: AirportCode, now = Date.now()): FlightFare[] {
  const parsed = cheapResponse.safeParse(body);
  if (!parsed.success || !parsed.data.success || !parsed.data.data) return [];
  const fares: FlightFare[] = [];
  for (const [destination, variants] of Object.entries(parsed.data.data)) {
    for (const raw of Object.values(variants)) {
      const item = cheapItem.safeParse(raw);
      if (!item.success) continue;
      const expiresAt = item.data.expires_at ? Date.parse(item.data.expires_at) : NaN;
      if (Number.isFinite(expiresAt) && expiresAt <= now) continue;
      const fare = toFare(
        {
          origin,
          destinationCandidates: [destination],
          searchDestination: destination,
          priceHuf: item.data.price,
          departureAt: item.data.departure_at,
          returnAt: item.data.return_at,
          airline: item.data.airline,
        },
        now,
      );
      if (fare) fares.push(fare);
    }
  }
  return fares;
}

/** DDMM, as in Aviasales search paths. */
const ddmm = (day: string): string => `${day.slice(8, 10)}${day.slice(5, 7)}`;

/**
 * Aviasales search link for the fare's exact dates and group size, tagged with
 * the partner marker. A solo search reuses the API's ticket link so the same
 * ticket opens; a group gets a plain search for the same dates and route.
 */
export function buildAviasalesUrl(fare: FlightFare, travelers: number, marker: string): string {
  let url: URL | null = null;
  if (travelers === 1 && fare.link?.startsWith('/search/')) {
    const candidate = new URL(fare.link, AVIASALES_BASE);
    if (candidate.origin === AVIASALES_BASE) url = candidate;
  }
  if (!url) {
    const path = `${fare.origin}${ddmm(fare.departDate)}${fare.searchDestination}${ddmm(fare.returnDate)}${travelers}`;
    url = new URL(`/search/${path}`, AVIASALES_BASE);
  }
  url.searchParams.set('currency', 'huf');
  url.searchParams.set('marker', marker);
  return url.toString();
}

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

async function getJson(url: URL, token: string, fetchImpl: FetchLike): Promise<unknown> {
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json', 'Accept-Encoding': 'gzip, deflate', 'X-Access-Token': token },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Travelpayouts ${url.pathname} responded with ${response.status}`);
  return response.json();
}

function monthsFrom(now: number, count: number): string[] {
  const start = new Date(now);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    return d.toISOString().slice(0, 7);
  });
}

export interface FareSnapshot {
  fares: FlightFare[];
  /** When the upstream API was queried (ISO 8601). */
  fetchedAt: string;
}

/**
 * Every round-trip fare from one origin, from both endpoints. Endpoints that fail
 * are skipped; it throws only when all of them fail.
 */
export async function fetchFaresForOrigin(
  config: TravelpayoutsConfig,
  origin: AirportCode,
  fetchImpl: FetchLike = fetch,
  now = Date.now(),
): Promise<FareSnapshot> {
  const requests: Promise<FlightFare[]>[] = monthsFrom(now, MONTHS_AHEAD).map(async (month) => {
    const url = new URL('/aviasales/v3/prices_for_dates', API_BASE);
    url.searchParams.set('origin', origin);
    url.searchParams.set('departure_at', month);
    url.searchParams.set('one_way', 'false');
    url.searchParams.set('unique', 'false');
    url.searchParams.set('sorting', 'price');
    url.searchParams.set('currency', 'huf');
    url.searchParams.set('market', config.market);
    url.searchParams.set('limit', '1000');
    url.searchParams.set('token', config.token);
    return parsePricesForDates(await getJson(url, config.token, fetchImpl), origin, now);
  });

  requests.push(
    (async () => {
      const url = new URL('/v1/prices/cheap', API_BASE);
      url.searchParams.set('origin', origin);
      url.searchParams.set('destination', '-');
      url.searchParams.set('currency', 'huf');
      url.searchParams.set('token', config.token);
      return parseCheapPrices(await getJson(url, config.token, fetchImpl), origin, now);
    })(),
  );

  const results = await Promise.allSettled(requests);
  const fulfilled = results.filter((r): r is PromiseFulfilledResult<FlightFare[]> => r.status === 'fulfilled');
  if (fulfilled.length === 0) {
    const reason = results[0]?.status === 'rejected' ? results[0].reason : undefined;
    throw reason instanceof Error ? reason : new Error('Travelpayouts: every request failed');
  }
  return { fares: fulfilled.flatMap((r) => r.value), fetchedAt: new Date(now).toISOString() };
}

const fareCache = new TtlCache<FareSnapshot>(FARE_CACHE_TTL_MS, { maxEntries: 20 });

/** Fares for an origin, cached for an hour so searches are fast and the API isn't hammered. */
export function getFaresForOrigin(
  config: TravelpayoutsConfig,
  origin: AirportCode,
  fetchImpl: FetchLike = fetch,
): Promise<FareSnapshot> {
  return fareCache.getOrLoad(`${origin}|${config.market}`, () => fetchFaresForOrigin(config, origin, fetchImpl));
}

/** For tests. */
export function clearFareCache(): void {
  fareCache.clear();
}

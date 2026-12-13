import { z } from 'zod';
import type {
  AirportCode,
  DealSearchInput,
  DealSearchResult,
  DurationPreset,
  TravelDeal,
} from '../../src/types/deals';
import {
  getCityCostEstimate,
  getOriginTransferCostHuf,
  getOriginTransferNote,
  type CityCostEstimate,
} from '../../src/lib/data/cityCostEstimates';
import type { DealProvider } from '../../src/lib/providers/dealProvider';
import { DURATION_NIGHTS, selectDealsForBudget } from '../../src/lib/providers/dealSelection';
import { mockDealProvider } from '../../src/lib/providers/mockDealProvider';

const UPSTREAM_TIMEOUT_MS = 8_000;

/** Nights requested from the flight API for each preset. */
const TARGET_NIGHTS: Record<DurationPreset, number> = {
  weekend: 3,
  short_trip: 4,
  one_week: 7,
};

/**
 * Expected upstream payload:
 * `{ quotes: [{ destination: "BRI", priceHuf: 38000, nights?: 3, deepLink?: "https://..." }] }`
 * Quotes are validated one by one; malformed entries are skipped.
 */
const upstreamResponseSchema = z.object({ quotes: z.array(z.unknown()) });

const quoteSchema = z.object({
  destination: z.string().regex(/^[A-Za-z]{3}$/),
  priceHuf: z.number().positive(),
  nights: z.number().int().positive().optional(),
  deepLink: z.url({ protocol: /^https$/ }).optional(),
});

type FlightQuote = z.infer<typeof quoteSchema>;

interface FlightApiConfig {
  url: string;
  key: string;
}

function readConfig(): FlightApiConfig | null {
  const url = process.env.FLIGHT_API_URL?.trim();
  const key = process.env.FLIGHT_API_KEY?.trim();
  return url && key ? { url, key } : null;
}

async function fetchQuotes(
  config: FlightApiConfig,
  origin: AirportCode,
  nights: number,
): Promise<FlightQuote[]> {
  const url = new URL(config.url);
  url.searchParams.set('origin', origin);
  url.searchParams.set('nights', String(nights));
  url.searchParams.set('currency', 'HUF');

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${config.key}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Flight API responded with ${response.status}`);
  }

  const { quotes } = upstreamResponseSchema.parse(await response.json());
  return quotes.flatMap((raw) => {
    const parsed = quoteSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

function buildBookingUrl(origin: AirportCode, destination: string): string {
  const url = new URL('https://www.google.com/travel/flights');
  url.searchParams.set('q', `Flights from ${origin} to ${destination}`);
  url.searchParams.set('hl', 'hu');
  url.searchParams.set('curr', 'HUF');
  return url.toString();
}

/** Baseline highlight; the AI enricher may replace it for the top deals. */
function defaultHighlight(city: CityCostEstimate, nights: number): string {
  const perDay = Math.round(city.avgDailySpendHuf / 1000);
  return `${city.cityHu}: ${nights} éjszaka, napi kb. ${perDay} ezer Ft költőpénzzel számolva.`;
}

function toDeal(
  quote: FlightQuote,
  city: CityCostEstimate,
  origin: AirportCode,
  fallbackNights: number,
): TravelDeal {
  const airportCode = quote.destination.toUpperCase();
  const nights = quote.nights ?? fallbackNights;
  const flightPriceHuf = Math.round(quote.priceHuf);
  const stayTotalHuf = city.avgStayPerNightHuf * nights;
  const dailySpendTotalHuf = city.avgDailySpendHuf * nights;
  const transferHuf = getOriginTransferCostHuf(origin);

  return {
    id: `${origin}-${airportCode}-${nights}`.toLowerCase(),
    destinationCity: city.cityHu,
    destinationCountry: city.countryHu,
    airportCode,
    region: city.region,
    origin,
    durationNights: nights,
    flightPriceHuf,
    stayTotalHuf,
    dailySpendTotalHuf,
    totalEstimatedHuf: flightPriceHuf + stayTotalHuf + dailySpendTotalHuf + transferHuf,
    transferNote: getOriginTransferNote(origin),
    aiHighlightHu: defaultHighlight(city, nights),
    bookingUrl: quote.deepLink ?? buildBookingUrl(origin, airportCode),
    tags: [...city.tags],
  };
}

export class LiveDealProvider implements DealProvider {
  async search(input: DealSearchInput): Promise<DealSearchResult> {
    const config = readConfig();
    if (!config) {
      return { deals: await mockDealProvider.searchDeals(input), isFallback: true };
    }

    try {
      const targetNights = TARGET_NIGHTS[input.duration];
      const { min, max } = DURATION_NIGHTS[input.duration];
      const quotes = await fetchQuotes(config, input.origin, targetNights);

      // Keep the cheapest quote per destination + length.
      const byId = new Map<string, TravelDeal>();
      for (const quote of quotes) {
        const city = getCityCostEstimate(quote.destination);
        if (!city) continue;
        if (input.region !== 'anywhere' && city.region !== input.region) continue;

        const deal = toDeal(quote, city, input.origin, targetNights);
        if (deal.durationNights < min || deal.durationNights > max) continue;

        const existing = byId.get(deal.id);
        if (!existing || deal.totalEstimatedHuf < existing.totalEstimatedHuf) {
          byId.set(deal.id, deal);
        }
      }

      return {
        deals: selectDealsForBudget([...byId.values()], input.budgetHuf),
        isFallback: false,
      };
    } catch (err) {
      console.warn('[liveDealProvider] Élő keresés sikertelen, mock adatokra váltunk:', err);
      return { deals: await mockDealProvider.searchDeals(input), isFallback: true };
    }
  }

  async searchDeals(input: DealSearchInput): Promise<TravelDeal[]> {
    return (await this.search(input)).deals;
  }
}

export const liveDealProvider = new LiveDealProvider();

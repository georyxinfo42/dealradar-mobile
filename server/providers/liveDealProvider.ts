import { z } from 'zod';
import type { AirportCode, DealSearchInput, DealSearchResult, TravelDeal } from '../../src/types/deals';
import {
  estimateLocalCosts,
  getCityCostEstimate,
  getOriginTransferCostHuf,
  getOriginTransferNote,
  type CityCostEstimate,
} from '../../src/lib/data/cityCostEstimates';
import type { DealProvider } from '../../src/lib/providers/dealProvider';
import { resolveTripNights, selectDealsForBudget } from '../../src/lib/providers/dealSelection';
import { mockDealProvider } from '../../src/lib/providers/mockDealProvider';
import { buildAffiliateUrl } from '../../src/lib/affiliate/buildAffiliateUrl';

const UPSTREAM_TIMEOUT_MS = 8_000;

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

/** Baseline highlight; the AI enricher may replace it for the top deals. */
function defaultHighlight(city: CityCostEstimate): string {
  return city.pitchHu;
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
  const { stayTotalHuf, dailySpendTotalHuf } = estimateLocalCosts(city, nights);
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
    aiHighlightHu: defaultHighlight(city),
    bookingUrl:
      quote.deepLink ??
      buildAffiliateUrl({ kind: 'flight', origin, airportCode, durationNights: nights }),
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
      const { target: targetNights, min, max } = resolveTripNights(input);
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

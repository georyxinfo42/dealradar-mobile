import type { DealSearchInput, DealSearchResult, TravelDeal } from '../../src/types/deals';
import { estimateLocalCosts, getCityCostEstimate, getOriginTransferNote } from '../../src/lib/data/cityCostEstimates';
import type { DealProvider } from '../../src/lib/providers/dealProvider';
import { resolveTripNights, selectDealsForBudget } from '../../src/lib/providers/dealSelection';
import { matchesDestination, mockDealProvider } from '../../src/lib/providers/mockDealProvider';
import { applyTravelerPricing, resolveTravelers } from '../../src/lib/travelers';
import {
  buildAviasalesUrl,
  getFaresForOrigin,
  isLiveOrigin,
  readTravelpayoutsConfig,
  type EnvVars,
  type FareSnapshot,
  type FetchLike,
  type FlightFare,
  type TravelpayoutsConfig,
} from './travelpayouts';

/** Display names for common carriers; unknown IATA codes are shown as-is. */
const AIRLINE_NAMES: Readonly<Record<string, string>> = {
  W6: 'Wizz Air',
  W4: 'Wizz Air Malta',
  W9: 'Wizz Air UK',
  FR: 'Ryanair',
  RK: 'Ryanair UK',
  U2: 'easyJet',
  EC: 'easyJet Europe',
  VY: 'Vueling',
  PC: 'Pegasus',
  LH: 'Lufthansa',
  OS: 'Austrian',
  LX: 'Swiss',
  LO: 'LOT',
  KL: 'KLM',
  AF: 'Air France',
  BA: 'British Airways',
  AZ: 'ITA Airways',
  A3: 'Aegean',
  TP: 'TAP Air Portugal',
  IB: 'Iberia',
  TK: 'Turkish Airlines',
  QR: 'Qatar Airways',
  EK: 'Emirates',
  EY: 'Etihad',
  FZ: 'flydubai',
  RJ: 'Royal Jordanian',
  LY: 'El Al',
  MS: 'EgyptAir',
  WY: 'Oman Air',
  SQ: 'Singapore Airlines',
  TG: 'Thai Airways',
  CA: 'Air China',
  HU: 'Hainan Airlines',
  MU: 'China Eastern',
  KE: 'Korean Air',
  // Names as in the Travelpayouts airline directory (api.travelpayouts.com/data/en/airlines.json).
  LW: 'Lauda Europe',
  RR: 'Buzz',
  U5: 'SkyUp MT',
  VF: 'AJet',
};

const roundTo1000 = (n: number) => Math.round(n / 1000) * 1000;

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : roundTo1000((sorted[mid - 1] + sorted[mid]) / 2);
}

/** A priced deal for a fare, per person, for the search's group size; null for unknown destinations. */
export function fareToDeal(
  fare: FlightFare,
  travelers: number,
  marker: string,
  typicalFlightPriceHuf?: number,
): TravelDeal | null {
  const city = getCityCostEstimate(fare.destination);
  if (!city) return null;
  const { stayTotalHuf, dailySpendTotalHuf } = estimateLocalCosts(city, fare.nights);

  const solo: TravelDeal = {
    id: `${fare.origin}-${fare.destination}-${fare.departDate}-${fare.nights}`.toLowerCase(),
    destinationCity: city.cityHu,
    destinationCountry: city.countryHu,
    airportCode: fare.destination,
    region: city.region,
    origin: fare.origin,
    durationNights: fare.nights,
    flightPriceHuf: fare.priceHuf,
    stayTotalHuf,
    dailySpendTotalHuf,
    // Ground transfer to VIE/BTS is shown separately in the app, as for estimates.
    totalEstimatedHuf: fare.priceHuf + stayTotalHuf + dailySpendTotalHuf,
    transferNote: getOriginTransferNote(fare.origin),
    aiHighlightHu: city.pitchHu,
    bookingUrl: buildAviasalesUrl(fare, travelers, marker),
    tags: [...city.tags],
    ...(fare.airline ? { airlineName: AIRLINE_NAMES[fare.airline.toUpperCase()] ?? fare.airline.toUpperCase() } : {}),
    ...(fare.transfers !== undefined ? { stopsCount: fare.transfers } : {}),
    ...(typicalFlightPriceHuf ? { typicalFlightPriceHuf } : {}),
    departDate: fare.departDate,
    returnDate: fare.returnDate,
  };
  return applyTravelerPricing(solo, travelers);
}

/**
 * Live deals for a search from a fare snapshot: per destination, the cheapest
 * fare whose length fits the requested trip, priced for the group.
 */
export function buildLiveDeals(snapshot: FareSnapshot, input: DealSearchInput, marker: string): TravelDeal[] {
  const { min, max } = resolveTripNights(input);
  const travelers = resolveTravelers(input);

  const byDestination = new Map<string, FlightFare[]>();
  for (const fare of snapshot.fares) {
    if (fare.origin !== input.origin) continue;
    const city = getCityCostEstimate(fare.destination);
    if (!city || !matchesDestination(input, city)) continue;
    const list = byDestination.get(fare.destination) ?? [];
    list.push(fare);
    byDestination.set(fare.destination, list);
  }

  const deals: TravelDeal[] = [];
  for (const fares of byDestination.values()) {
    const fitting = fares.filter((f) => f.nights >= min && f.nights <= max);
    if (fitting.length === 0) continue;
    const cheapest = fitting.reduce((best, f) => (f.priceHuf < best.priceHuf ? f : best));
    const typical = median(fares.map((f) => f.priceHuf));
    const deal = fareToDeal(cheapest, travelers, marker, typical);
    if (deal) deals.push(deal);
  }
  return deals;
}

export interface LiveDealProviderOptions {
  env?: EnvVars;
  fetchImpl?: FetchLike;
}

/**
 * Real Travelpayouts fares when `TRAVELPAYOUTS_API_TOKEN` is set and the origin
 * has live data; curated estimates (`isFallback: true`) otherwise, when nothing
 * fits the search, or when the API fails.
 */
export class LiveDealProvider implements DealProvider {
  private readonly options: LiveDealProviderOptions;

  constructor(options: LiveDealProviderOptions = {}) {
    this.options = options;
  }

  private config(): TravelpayoutsConfig | null {
    return readTravelpayoutsConfig(this.options.env ?? process.env);
  }

  get isConfigured(): boolean {
    return this.config() !== null;
  }

  async search(input: DealSearchInput): Promise<DealSearchResult> {
    const config = this.config();
    if (!config || !isLiveOrigin(input.origin)) return this.fallback(input);

    try {
      const snapshot = await getFaresForOrigin(config, input.origin, this.options.fetchImpl);
      const deals = buildLiveDeals(snapshot, input, config.marker);
      if (deals.length === 0) return this.fallback(input);
      return {
        deals: selectDealsForBudget(deals, input.budgetHuf),
        isFallback: false,
        updatedAt: snapshot.fetchedAt,
      };
    } catch (err) {
      console.warn('[liveDealProvider] Élő keresés sikertelen, becsült ajánlatokra váltunk:', err);
      return this.fallback(input);
    }
  }

  async searchDeals(input: DealSearchInput): Promise<TravelDeal[]> {
    return (await this.search(input)).deals;
  }

  private async fallback(input: DealSearchInput): Promise<DealSearchResult> {
    return { deals: await mockDealProvider.searchDeals(input), isFallback: true };
  }
}

export const liveDealProvider = new LiveDealProvider();

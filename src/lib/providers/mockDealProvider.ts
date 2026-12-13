import type { AirportCode, DealSearchInput, TravelDeal } from '../../types/deals';
import type { DealProvider } from './dealProvider';
import { estimateLocalCosts, getCityCostEstimate, getOriginTransferNote } from '../data/cityCostEstimates';
import { FLIGHT_ROUTES, ORIGIN_FARE_FACTOR, type FlightOption, type FlightRoute } from '../data/flightRoutes';
import { buildAffiliateUrl } from '../affiliate/buildAffiliateUrl';
import { applyTravelerPricing, resolveTravelers } from '../travelers';
import { resolveTripNights, selectDealsForBudget } from './dealSelection';

/** For "Bárhova", keep the feed varied: at most this many carriers per destination. */
const MAX_OPTIONS_PER_DEST_ANYWHERE = 2;

/** Deterministic 0..1 value from a string, so estimates are stable between searches. */
function hash01(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

const roundTo1000 = (n: number) => Math.round(n / 1000) * 1000;

/** Short trips land on peak weekend days; long stays can pick cheaper mid-week flights. */
function flightLengthFactor(nights: number): number {
  if (nights <= 3) return 1.06;
  if (nights >= 10) return 0.96;
  return 1;
}

function flightPrice(route: FlightRoute, option: FlightOption, origin: AirportCode, nights: number): number {
  const originFactor = ORIGIN_FARE_FACTOR[origin][option.tier === 'budget' ? 'budget' : 'other'];
  const jitter = 0.94 + hash01(`${origin}${route.dest}${option.airline}${nights}`) * 0.12;
  return roundTo1000(route.baseFareHuf * option.priceFactor * originFactor * flightLengthFactor(nights) * jitter);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function buildDeal(route: FlightRoute, option: FlightOption, origin: AirportCode, nights: number): TravelDeal | null {
  const city = getCityCostEstimate(route.dest);
  if (!city) return null;

  const flightPriceHuf = flightPrice(route, option, origin, nights);
  const { stayTotalHuf, dailySpendTotalHuf } = estimateLocalCosts(city, nights);

  return {
    id: `${origin}-${route.dest}-${slug(option.airline)}-${nights}`.toLowerCase(),
    destinationCity: city.cityHu,
    destinationCountry: city.countryHu,
    airportCode: route.dest,
    region: city.region,
    origin,
    durationNights: nights,
    flightPriceHuf,
    stayTotalHuf,
    dailySpendTotalHuf,
    totalEstimatedHuf: flightPriceHuf + stayTotalHuf + dailySpendTotalHuf,
    transferNote: getOriginTransferNote(origin),
    aiHighlightHu: city.pitchHu,
    bookingUrl: buildAffiliateUrl({ kind: 'flight', origin, airportCode: route.dest, durationNights: nights }),
    tags: [...city.tags],
    airlineName: option.airline,
    stopsCount: option.stops,
    viaAirport: option.via,
    fareTier: option.tier,
  };
}

/**
 * Picks a varied subset of a destination's options: the cheapest first, then one
 * that differs in stops or tier (e.g. a direct full-service flight next to a low-cost one).
 */
function pickVaried(deals: TravelDeal[], limit: number): TravelDeal[] {
  const sorted = [...deals].sort((a, b) => a.flightPriceHuf - b.flightPriceHuf);
  if (sorted.length <= limit) return sorted;
  const picked = [sorted[0]];
  for (const deal of sorted.slice(1)) {
    if (picked.length >= limit) break;
    const differs = picked.every((p) => p.stopsCount !== deal.stopsCount || p.fareTier !== deal.fareTier);
    if (differs) picked.push(deal);
  }
  for (const deal of sorted) {
    if (picked.length >= limit) break;
    if (!picked.includes(deal)) picked.push(deal);
  }
  return picked;
}

/** Median fare across the carriers on a route: what a traveller "usually" pays there. */
function medianFlightPrice(deals: readonly TravelDeal[]): number | undefined {
  if (deals.length === 0) return undefined;
  const prices = deals.map((d) => d.flightPriceHuf).sort((a, b) => a - b);
  const mid = Math.floor(prices.length / 2);
  return prices.length % 2 === 1 ? prices[mid] : roundTo1000((prices[mid - 1] + prices[mid]) / 2);
}

/** True when the destination passes the search's country filter, or its region filter when no country is picked. */
export function matchesDestination(
  input: Pick<DealSearchInput, 'region' | 'countries'>,
  destination: { region: string; countryHu: string },
): boolean {
  if (input.countries && input.countries.length > 0) return input.countries.includes(destination.countryHu);
  return input.region === 'anywhere' || destination.region === input.region;
}

/** All estimated deals for a search before budget selection, priced per person for the group. */
export function generateMockCandidates(input: DealSearchInput): TravelDeal[] {
  const nights = resolveTripNights(input).target;
  const travelers = resolveTravelers(input);
  // A broad search shows a varied feed; a narrowed one (region or countries) shows every carrier.
  const broad = input.region === 'anywhere' && !input.countries?.length;
  const candidates: TravelDeal[] = [];

  for (const route of FLIGHT_ROUTES) {
    const city = getCityCostEstimate(route.dest);
    if (!city || !matchesDestination(input, city)) continue;

    const routeDeals = route.options
      .filter((option) => option.origins.includes(input.origin))
      .map((option) => buildDeal(route, option, input.origin, nights))
      .filter((deal): deal is TravelDeal => deal !== null);
    const typicalFlightPriceHuf = medianFlightPrice(routeDeals);
    const deals = routeDeals.map((deal) => applyTravelerPricing({ ...deal, typicalFlightPriceHuf }, travelers));

    candidates.push(...(broad ? pickVaried(deals, MAX_OPTIONS_PER_DEST_ANYWHERE) : deals));
  }
  return candidates;
}

export class MockDealProvider implements DealProvider {
  async searchDeals(input: DealSearchInput): Promise<TravelDeal[]> {
    return selectDealsForBudget(generateMockCandidates(input), input.budgetHuf);
  }
}

export const mockDealProvider = new MockDealProvider();

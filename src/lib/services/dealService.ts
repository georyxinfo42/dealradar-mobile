import { API_BASE_URL, DEALS_API_ENDPOINT } from '../../config/api';
import type { DealSearchInput, TravelDeal } from '../../types/deals';
import type { Itinerary, ItineraryRequest } from '../../types/itinerary';
import { buildTemplateItinerary } from '../itinerary/templateItinerary';
import { refineDealsForSearch } from '../providers/dealSelection';
import { mockDealProvider } from '../providers/mockDealProvider';
import { getCachedSearch, setCachedSearch } from '../storage/appStorage';
import { dealSearchResponseSchema, itinerarySchema } from '../validation/schemas';
import { buildDealsQueryUrl } from './dealsQuery';
import { getJson, postJson } from './http';

export interface DealFetchResult {
  deals: TravelDeal[];
  /** True when the deals came from the live backend (now or from its cached response). */
  isLive: boolean;
  /** True when served from the on-device 1-hour cache. */
  isCached: boolean;
  /** When the live prices were fetched upstream (ISO 8601); only set for live results. */
  updatedAt?: string;
}

async function curatedResult(input: DealSearchInput): Promise<DealFetchResult> {
  return { deals: await mockDealProvider.searchDeals(input), isLive: false, isCached: false };
}

/**
 * Live Travelpayouts deals from `GET {DEALS_API_ENDPOINT}?origin=…&currency=HUF&travelers=…`
 * when the backend is configured, with a 1-hour on-device cache. Falls back to the
 * local curated deals on any network, timeout, server or shape error (and when no
 * backend is set), so a search always returns something and never throws.
 */
export async function fetchDeals(input: DealSearchInput): Promise<DealFetchResult> {
  if (!DEALS_API_ENDPOINT) return curatedResult(input);

  const cached = await getCachedSearch(input);
  if (cached) {
    return {
      deals: refineDealsForSearch(cached.deals, input),
      isLive: true,
      isCached: true,
      ...(cached.updatedAt ? { updatedAt: cached.updatedAt } : {}),
    };
  }

  try {
    const body = dealSearchResponseSchema.parse(await getJson(buildDealsQueryUrl(DEALS_API_ENDPOINT, input)));
    // The server serves curated data itself when it has no live prices; don't cache that as live.
    if (body.isFallback) return { deals: refineDealsForSearch(body.deals, input), isLive: false, isCached: false };
    // Re-applied on every read too; idempotent for deals the server already priced for the group.
    await setCachedSearch(input, body.deals, body.updatedAt);
    return {
      deals: refineDealsForSearch(body.deals, input),
      isLive: true,
      isCached: false,
      ...(body.updatedAt ? { updatedAt: body.updatedAt } : {}),
    };
  } catch {
    return curatedResult(input);
  }
}

export interface ItineraryFetchResult {
  itinerary: Itinerary;
  isLive: boolean;
}

export function toItineraryRequest(deal: TravelDeal): Omit<ItineraryRequest, 'sessionId'> {
  return {
    dealId: deal.id,
    destinationCity: deal.destinationCity,
    destinationCountry: deal.destinationCountry,
    airportCode: deal.airportCode,
    durationNights: deal.durationNights,
    dailySpendTotalHuf: deal.dailySpendTotalHuf,
    transferNote: deal.transferNote,
    tags: deal.tags.slice(0, 10),
    ...(deal.travelers && deal.travelers > 1 ? { travelers: deal.travelers } : {}),
  };
}

/**
 * AI itinerary from `POST {API_BASE_URL}/api/itinerary` when configured, otherwise
 * (or on any failure) the built-in template, so the user always gets a plan.
 * `purchaseToken` is forwarded as `sessionId` for server-side purchase verification.
 */
export async function fetchItinerary(deal: TravelDeal, purchaseToken?: string): Promise<ItineraryFetchResult> {
  const request = toItineraryRequest(deal);
  if (API_BASE_URL) {
    try {
      const body = { ...request, ...(purchaseToken ? { sessionId: purchaseToken } : {}) };
      const itinerary = itinerarySchema.parse(await postJson(`${API_BASE_URL}/api/itinerary`, body));
      return { itinerary, isLive: true };
    } catch {
      // Fall through to the template.
    }
  }
  return { itinerary: buildTemplateItinerary(request), isLive: false };
}

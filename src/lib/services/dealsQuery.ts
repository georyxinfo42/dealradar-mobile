import type { DealSearchInput } from '../../types/deals';
import { resolveTravelers } from '../travelers';

/**
 * `GET /api/deals` URL for a search. Prices are always requested in HUF, for the
 * group size; the backend prices per person and builds group booking links.
 */
export function buildDealsQueryUrl(endpoint: string, input: DealSearchInput): string {
  const url = new URL(endpoint);
  url.searchParams.set('origin', input.origin);
  url.searchParams.set('currency', 'HUF');
  url.searchParams.set('travelers', String(resolveTravelers(input)));
  url.searchParams.set('budget', String(input.budgetHuf));
  url.searchParams.set('region', input.region);
  url.searchParams.set('duration', input.duration);
  if (input.duration === 'custom' && input.customNights !== undefined) {
    url.searchParams.set('nights', String(input.customNights));
  }
  if (input.countries?.length) url.searchParams.set('countries', input.countries.join(','));
  return url.toString();
}

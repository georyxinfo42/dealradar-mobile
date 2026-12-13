import type { FareTier, TravelDeal, TravelStyle } from '../types/deals';

export type DealSort = 'recommended' | 'cheapest' | 'savings' | 'direct' | 'flight';

export const DEFAULT_SORT: DealSort = 'recommended';

export const SORT_LABELS: Record<DealSort, string> = {
  recommended: 'Ajánlott',
  cheapest: 'Legolcsóbb',
  savings: 'Legnagyobb spórolás',
  direct: 'Közvetlen',
  flight: 'Repjegy',
};

export interface SortOptions {
  /** Tunes the `recommended` order; defaults to `balanced`. */
  travelStyle?: TravelStyle;
}

/** HUF saved on the flight versus the route's typical fare; null when the typical fare is unknown. */
export function flightSavingsHuf(deal: TravelDeal): number | null {
  return deal.typicalFlightPriceHuf === undefined ? null : deal.typicalFlightPriceHuf - deal.flightPriceHuf;
}

/** Penalty multiplier per connection, by travel style. */
const STOP_PENALTY: Record<TravelStyle, number> = { budget: 0, balanced: 0.08, comfort: 0.18 };

/** Comfort travellers lean towards full-service carriers. */
const TIER_FACTOR: Record<TravelStyle, Record<FareTier, number>> = {
  budget: { budget: 1, standard: 1, comfort: 1 },
  balanced: { budget: 1, standard: 1, comfort: 1 },
  comfort: { budget: 1.1, standard: 1, comfort: 0.92 },
};

/**
 * Lower is better: cost per night, adjusted for the traveller's style.
 * Budget travellers get pure value; others pay a soft penalty for connections.
 */
export function recommendationScore(deal: TravelDeal, travelStyle: TravelStyle = 'balanced'): number {
  const perNight = deal.totalEstimatedHuf / Math.max(1, deal.durationNights);
  // Unknown stop count (older saved deals) is treated as one connection.
  const stops = deal.stopsCount ?? 1;
  const tier = TIER_FACTOR[travelStyle][deal.fareTier ?? 'standard'];
  return perNight * (1 + STOP_PENALTY[travelStyle] * stops) * tier;
}

const byTotal = (a: TravelDeal, b: TravelDeal) => a.totalEstimatedHuf - b.totalEstimatedHuf;

function comparator(sort: DealSort, style: TravelStyle): (a: TravelDeal, b: TravelDeal) => number {
  switch (sort) {
    case 'recommended':
      return (a, b) => recommendationScore(a, style) - recommendationScore(b, style) || byTotal(a, b);
    case 'cheapest':
      return byTotal;
    case 'savings':
      // Biggest saving first; deals without a typical fare go last, cheapest first.
      return (a, b) => {
        const sa = flightSavingsHuf(a);
        const sb = flightSavingsHuf(b);
        if (sa === null || sb === null) return Number(sa === null) - Number(sb === null) || byTotal(a, b);
        return sb - sa || byTotal(a, b);
      };
    case 'direct':
      // Unknown stops (older saved deals) sort after known connections.
      return (a, b) => (a.stopsCount ?? 9) - (b.stopsCount ?? 9) || byTotal(a, b);
    case 'flight':
      return (a, b) => a.flightPriceHuf - b.flightPriceHuf || byTotal(a, b);
  }
}

/**
 * Sorts deals without mutating the input. Over-budget alternatives always stay
 * last, ordered by smallest overage regardless of the chosen sort.
 */
export function sortDeals(deals: readonly TravelDeal[], sort: DealSort, options: SortOptions = {}): TravelDeal[] {
  const compare = comparator(sort, options.travelStyle ?? 'balanced');
  return [...deals].sort((a, b) => {
    const group = Number(!!a.overBudget) - Number(!!b.overBudget);
    if (group !== 0) return group;
    return a.overBudget ? byTotal(a, b) : compare(a, b);
  });
}

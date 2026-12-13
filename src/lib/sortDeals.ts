import type { TravelDeal } from '../types/deals';

export type DealSort = 'value' | 'price' | 'direct' | 'flight';

export const SORT_LABELS: Record<DealSort, string> = {
  value: 'Ár/érték',
  price: 'Legolcsóbb',
  direct: 'Közvetlen',
  flight: 'Repjegy',
};

const byTotal = (a: TravelDeal, b: TravelDeal) => a.totalEstimatedHuf - b.totalEstimatedHuf;

const comparators: Record<DealSort, (a: TravelDeal, b: TravelDeal) => number> = {
  value: (a, b) => a.totalEstimatedHuf / a.durationNights - b.totalEstimatedHuf / b.durationNights,
  price: byTotal,
  // Unknown stops (older saved deals) sort after known connections.
  direct: (a, b) => (a.stopsCount ?? 9) - (b.stopsCount ?? 9) || byTotal(a, b),
  flight: (a, b) => a.flightPriceHuf - b.flightPriceHuf,
};

/**
 * Sorts deals without mutating the input. Over-budget alternatives always stay
 * last, ordered by smallest overage regardless of the chosen sort.
 */
export function sortDeals(deals: readonly TravelDeal[], sort: DealSort): TravelDeal[] {
  const compare = comparators[sort];
  return [...deals].sort((a, b) => {
    const group = Number(!!a.overBudget) - Number(!!b.overBudget);
    if (group !== 0) return group;
    return a.overBudget ? byTotal(a, b) : compare(a, b);
  });
}

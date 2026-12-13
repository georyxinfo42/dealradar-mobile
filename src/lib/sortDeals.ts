import type { TravelDeal } from '../types/deals';

export type DealSort = 'value' | 'price' | 'flight';

export const SORT_LABELS: Record<DealSort, string> = {
  value: 'Ár/érték',
  price: 'Legolcsóbb',
  flight: 'Legolcsóbb járat',
};

const comparators: Record<DealSort, (a: TravelDeal, b: TravelDeal) => number> = {
  value: (a, b) => a.totalEstimatedHuf / a.durationNights - b.totalEstimatedHuf / b.durationNights,
  price: (a, b) => a.totalEstimatedHuf - b.totalEstimatedHuf,
  flight: (a, b) => a.flightPriceHuf - b.flightPriceHuf,
};

/** Sorts deals without mutating the input; over-budget alternatives always stay last. */
export function sortDeals(deals: readonly TravelDeal[], sort: DealSort): TravelDeal[] {
  const compare = comparators[sort];
  return [...deals].sort((a, b) => Number(!!a.overBudget) - Number(!!b.overBudget) || compare(a, b));
}

import type { DurationPreset, TravelDeal } from '../../types/deals';

/** Nights allowed for each duration preset (inclusive). */
export const DURATION_NIGHTS: Record<DurationPreset, { min: number; max: number }> = {
  weekend: { min: 2, max: 3 },
  short_trip: { min: 4, max: 5 },
  one_week: { min: 6, max: 8 },
};

/** Over-budget alternatives may exceed the budget by at most this ratio. */
const OVER_BUDGET_TOLERANCE = 0.15;
const MIN_EXACT_MATCHES = 3;
const MAX_OVER_BUDGET_ALTERNATIVES = 2;

/** Lower cost per night = better value. */
const byValue = (a: TravelDeal, b: TravelDeal): number =>
  a.totalEstimatedHuf / a.durationNights - b.totalEstimatedHuf / b.durationNights;

/**
 * Deals within budget sorted by value; if there are too few, append a couple of
 * slightly-over-budget alternatives flagged with `overBudget`.
 */
export function selectDealsForBudget(candidates: TravelDeal[], budgetHuf: number): TravelDeal[] {
  const exact = candidates.filter((deal) => deal.totalEstimatedHuf <= budgetHuf).sort(byValue);

  if (exact.length >= MIN_EXACT_MATCHES) {
    return exact;
  }

  const overLimit = budgetHuf * (1 + OVER_BUDGET_TOLERANCE);
  const alternatives = candidates
    .filter((deal) => deal.totalEstimatedHuf > budgetHuf && deal.totalEstimatedHuf <= overLimit)
    .sort((a, b) => a.totalEstimatedHuf - b.totalEstimatedHuf)
    .slice(0, MAX_OVER_BUDGET_ALTERNATIVES)
    .map((deal) => ({
      ...deal,
      overBudget: true,
      tags: [...deal.tags, 'kicsit a kereten felül'],
    }));

  return [...exact, ...alternatives];
}

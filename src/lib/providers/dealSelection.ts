import {
  CUSTOM_NIGHTS_MAX,
  CUSTOM_NIGHTS_MIN,
  type DealSearchInput,
  type DurationPreset,
  type TravelDeal,
} from '../../types/deals';
import { applyTravelerPricing, resolveTravelers } from '../travelers';

export interface TripNights {
  /** Nights to price the trip for. */
  target: number;
  /** Inclusive range of nights an upstream quote may have and still match. */
  min: number;
  max: number;
}

const PRESET_NIGHTS: Record<Exclude<DurationPreset, 'custom'>, TripNights> = {
  weekend: { target: 3, min: 2, max: 3 },
  short_trip: { target: 4, min: 4, max: 5 },
  one_week: { target: 7, min: 6, max: 8 },
  two_weeks: { target: 14, min: 12, max: 15 },
};

/** Representative night count shown for each preset (e.g. in the stepper). */
export const presetTargetNights = (preset: Exclude<DurationPreset, 'custom'>): number => PRESET_NIGHTS[preset].target;

export const clampNights = (nights: number): number =>
  Math.min(CUSTOM_NIGHTS_MAX, Math.max(CUSTOM_NIGHTS_MIN, Math.round(nights)));

/** Night range for a search: a preset's window, or exactly the custom night count. */
export function resolveTripNights(input: Pick<DealSearchInput, 'duration' | 'customNights'>): TripNights {
  if (input.duration === 'custom') {
    const n = clampNights(input.customNights ?? PRESET_NIGHTS.short_trip.target);
    return { target: n, min: n, max: n };
  }
  return PRESET_NIGHTS[input.duration];
}

/** The feed is topped up with nearest over-budget options until it has at least this many cards. */
const MIN_RESULTS = 8;
/** Even with enough exact matches, show a few "stretch" options so users see what a bit more buys. */
const MIN_ALTERNATIVES_WHEN_SPARSE = 3;
const SPARSE_THRESHOLD = 5;
const MAX_RESULTS = 40;

/** Lower cost per night = better value. */
const byValue = (a: TravelDeal, b: TravelDeal): number =>
  a.totalEstimatedHuf / a.durationNights - b.totalEstimatedHuf / b.durationNights;

/**
 * Deals within budget sorted by value. When there are few, the list is topped up
 * with the nearest over-budget options (smallest overage first), flagged with
 * `overBudget`, so a search never comes back empty.
 */
export function selectDealsForBudget(candidates: TravelDeal[], budgetHuf: number): TravelDeal[] {
  const exact = candidates.filter((deal) => deal.totalEstimatedHuf <= budgetHuf).sort(byValue).slice(0, MAX_RESULTS);

  const wanted = Math.max(
    MIN_RESULTS - exact.length,
    exact.length < SPARSE_THRESHOLD ? MIN_ALTERNATIVES_WHEN_SPARSE : 0,
  );
  if (wanted <= 0) return exact;

  const alternatives = candidates
    .filter((deal) => deal.totalEstimatedHuf > budgetHuf)
    .sort((a, b) => a.totalEstimatedHuf - b.totalEstimatedHuf)
    .slice(0, wanted)
    .map((deal) => ({ ...deal, overBudget: true }));

  return [...exact, ...alternatives];
}

/**
 * Brings a live response (fresh or cached) in line with the search: the backend
 * prices one person for the whole region, so the country filter and group
 * pricing happen here, and the budget flag is re-checked because shared rooms
 * lower the per-person price. Idempotent.
 */
export function refineDealsForSearch(deals: readonly TravelDeal[], input: DealSearchInput): TravelDeal[] {
  const travelers = resolveTravelers(input);
  const countries = input.countries?.length ? new Set(input.countries) : null;
  return deals
    .filter((deal) => !countries || countries.has(deal.destinationCountry))
    .map((deal) => {
      const priced = applyTravelerPricing(deal, travelers);
      const overBudget = priced.totalEstimatedHuf > input.budgetHuf;
      return !!priced.overBudget === overBudget ? priced : { ...priced, overBudget: overBudget || undefined };
    });
}

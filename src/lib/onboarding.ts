import type { AirportCode, DealSearchInput, DurationPreset, TravelStyle } from '../types/deals';

/** Per-person budget choices offered during onboarding, in HUF. */
export const ONBOARDING_BUDGETS = [65_000, 120_000, 220_000, 400_000] as const;

export const DEFAULT_ONBOARDING_BUDGET = 120_000;

export const TRAVEL_STYLE_LABELS: Record<TravelStyle, string> = {
  budget: 'Fapados maxoló',
  balanced: 'Kiegyensúlyozott',
  comfort: 'Kényelmes',
};

export const TRAVEL_STYLE_DESCRIPTIONS: Record<TravelStyle, string> = {
  budget: 'A legolcsóbb út nyer, az átszállás belefér.',
  balanced: 'Jó ár, de inkább kevesebb átszállással.',
  comfort: 'Közvetlen járat és jobb légitársaság előnyben.',
};

export const TRAVEL_STYLES = Object.keys(TRAVEL_STYLE_LABELS) as TravelStyle[];

/** Trip length that fits a budget: bigger budgets open up longer trips. */
export function durationForBudget(budgetHuf: number): Exclude<DurationPreset, 'custom'> {
  if (budgetHuf <= 120_000) return 'weekend';
  if (budgetHuf <= 250_000) return 'short_trip';
  return 'one_week';
}

/** The first, tailored search run right after onboarding. */
export function buildOnboardingSearch(origin: AirportCode, budgetHuf: number): DealSearchInput {
  return { origin, budgetHuf, region: 'anywhere', duration: durationForBudget(budgetHuf) };
}

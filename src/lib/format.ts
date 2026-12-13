import type { AirportCode, DealSearchInput, DurationPreset, Region } from '../types/deals';
import { resolveTripNights } from './providers/dealSelection';

const hufNumber = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 0 });

/** Formats a number with Hungarian thousands separators, e.g. 65 000. */
export const formatNumber = (value: number): string => hufNumber.format(Math.round(value));

/** Formats a HUF amount, e.g. 65 000 Ft. */
export const formatHuf = (value: number): string => `${formatNumber(value)} Ft`;

const oneDecimal = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 1 });

/** Short HUF amount for chips, e.g. 350e or 1,2M. */
export const formatHufShort = (value: number): string =>
  value >= 1_000_000 ? `${oneDecimal.format(value / 1_000_000)}M` : `${formatNumber(value / 1000)}e`;

export const ORIGIN_LABELS: Record<AirportCode, string> = {
  BUD: 'Budapest',
  VIE: 'Bécs',
  BTS: 'Pozsony',
};

export const REGION_LABELS: Record<Region, string> = {
  anywhere: 'Bárhova',
  europe: 'Európa',
  asia: 'Ázsia',
  middle_east: 'Közel-Kelet',
};

export const DURATION_LABELS: Record<DurationPreset, string> = {
  weekend: 'Hétvége',
  short_trip: '4–5 éj',
  one_week: '1 hét',
  two_weeks: '2 hét',
  custom: 'Egyéni',
};

/** Trip length for summaries: the preset name, or "9 éj" for a custom length. */
export function formatTripLength(input: Pick<DealSearchInput, 'duration' | 'customNights'>): string {
  return input.duration === 'custom' ? `${resolveTripNights(input).target} éj` : DURATION_LABELS[input.duration];
}

/** "Közvetlen" or "1 átszállás". */
export function formatStops(stopsCount: number): string {
  return stopsCount === 0 ? 'Közvetlen' : `${stopsCount} átszállás`;
}

/** What a search targets: the picked countries ("Olaszország", "Olaszország +2") or the region. */
export function formatDestinationFilter(input: Pick<DealSearchInput, 'region' | 'countries'>): string {
  const countries = input.countries ?? [];
  if (countries.length === 0) return REGION_LABELS[input.region];
  return countries.length === 1 ? countries[0] : `${countries[0]} +${countries.length - 1}`;
}

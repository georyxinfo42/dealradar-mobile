import type { AirportCode, DurationPreset, Region } from '../types/deals';

const hufNumber = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 0 });

/** Formats a number with Hungarian thousands separators, e.g. 65 000. */
export const formatNumber = (value: number): string => hufNumber.format(Math.round(value));

/** Formats a HUF amount, e.g. 65 000 Ft. */
export const formatHuf = (value: number): string => `${formatNumber(value)} Ft`;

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
  weekend: 'Hétvége (2–3 éj)',
  short_trip: '4–5 éjszaka',
  one_week: '1 hét (7 éj)',
};

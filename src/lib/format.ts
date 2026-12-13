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

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Short local time of a price update: "14:05" today, "12. 13. 14:05" on another
 * day. Null for an invalid timestamp.
 */
export function formatUpdatedAt(iso: string, now: Date = new Date()): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay ? time : `${pad2(date.getMonth() + 1)}. ${pad2(date.getDate())}. ${time}`;
}

const MONTHS_SHORT_HU = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];

/** "máj. 15. – máj. 18." for YYYY-MM-DD dates; null when either is missing or malformed. */
export function formatTripDates(departDate: string | undefined, returnDate: string | undefined): string | null {
  const parse = (value: string | undefined) => {
    const match = value ? /^\d{4}-(\d{2})-(\d{2})$/.exec(value) : null;
    if (!match) return null;
    const month = Number(match[1]);
    const day = Number(match[2]);
    return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? `${MONTHS_SHORT_HU[month - 1]} ${day}.` : null;
  };
  const from = parse(departDate);
  const to = parse(returnDate);
  return from && to ? `${from} – ${to}` : null;
}

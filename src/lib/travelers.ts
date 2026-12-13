import { TRAVELERS_MAX, TRAVELERS_MIN, type DealSearchInput, type TravelDeal } from '../types/deals';

/**
 * Group size maths. Every price in the app stays per person (the budget is
 * "Keret / fő"); a group only changes how much of the room each person pays,
 * plus the trip total shown next to the per-person price.
 */

/** Starting value of the traveler control for new users. */
export const DEFAULT_TRAVELERS = 2;

/** One-tap choices next to the stepper. */
export const TRAVELER_PRESETS = [1, 2, 4] as const;

/** The accommodation estimates are for a double room / small apartment. */
export const GUESTS_PER_ROOM = 2;

export const clampTravelers = (count: number): number =>
  Number.isFinite(count) ? Math.min(TRAVELERS_MAX, Math.max(TRAVELERS_MIN, Math.round(count))) : TRAVELERS_MIN;

/** Group size of a search or deal; missing (older data) means one person. */
export const resolveTravelers = (value: Pick<DealSearchInput, 'travelers'> | Pick<TravelDeal, 'travelers'> | undefined): number =>
  clampTravelers(value?.travelers ?? TRAVELERS_MIN);

/** Rooms a group needs when two people share. */
export const roomsFor = (travelers: number): number => Math.ceil(clampTravelers(travelers) / GUESTS_PER_ROOM);

const roundTo1000 = (n: number) => Math.round(n / 1000) * 1000;

/** Per-person share of a stay that costs `soloStayHuf` for one room. */
export function sharedStayPerPersonHuf(soloStayHuf: number, travelers: number): number {
  const count = clampTravelers(travelers);
  return roundTo1000((soloStayHuf * roomsFor(count)) / count);
}

/**
 * Re-prices a solo deal for a group: flights and daily spend stay per person,
 * the stay is split across shared rooms. Deals already priced for a group are
 * returned unchanged, so this is safe to call twice.
 */
export function applyTravelerPricing(deal: TravelDeal, travelers: number): TravelDeal {
  const count = clampTravelers(travelers);
  if (count === TRAVELERS_MIN || resolveTravelers(deal) !== TRAVELERS_MIN) return deal;

  const stayTotalHuf = sharedStayPerPersonHuf(deal.stayTotalHuf, count);
  return {
    ...deal,
    stayTotalHuf,
    totalEstimatedHuf: deal.flightPriceHuf + stayTotalHuf + deal.dailySpendTotalHuf,
    travelers: count,
  };
}

/** Estimated cost of the whole trip for everyone in the group. */
export const groupTotalHuf = (deal: TravelDeal): number => deal.totalEstimatedHuf * resolveTravelers(deal);

/** "1 fő", "4 fő". */
export const formatTravelers = (count: number): string => `${clampTravelers(count)} fő`;

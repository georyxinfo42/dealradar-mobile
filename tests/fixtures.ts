import type { TravelDeal } from '../src/types/deals';

/** A minimal valid deal; override only what a test cares about. */
export function makeDeal(overrides: Partial<TravelDeal> & { id: string }): TravelDeal {
  const flightPriceHuf = overrides.flightPriceHuf ?? 40_000;
  const stayTotalHuf = overrides.stayTotalHuf ?? 60_000;
  const dailySpendTotalHuf = overrides.dailySpendTotalHuf ?? 30_000;
  return {
    destinationCity: 'Teszt',
    destinationCountry: 'Olaszország',
    airportCode: 'FCO',
    region: 'europe',
    origin: 'BUD',
    durationNights: 3,
    flightPriceHuf,
    stayTotalHuf,
    dailySpendTotalHuf,
    totalEstimatedHuf: flightPriceHuf + stayTotalHuf + dailySpendTotalHuf,
    aiHighlightHu: '',
    bookingUrl: 'https://www.skyscanner.hu',
    tags: [],
    ...overrides,
  };
}

export const ids = (deals: readonly TravelDeal[]) => deals.map((d) => d.id);

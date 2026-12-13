export type AirportCode = 'BUD' | 'VIE' | 'BTS';

export type Region = 'europe' | 'asia' | 'middle_east' | 'anywhere';

export type DurationPreset = 'weekend' | 'short_trip' | 'one_week';

export interface DealSearchInput {
  budgetHuf: number;
  origin: AirportCode;
  region: Region;
  duration: DurationPreset;
}

export interface TravelDeal {
  id: string;
  destinationCity: string;
  destinationCountry: string;
  airportCode: string;
  region: Exclude<Region, 'anywhere'>;
  origin: AirportCode;
  durationNights: number;
  flightPriceHuf: number;
  stayTotalHuf: number;
  dailySpendTotalHuf: number;
  totalEstimatedHuf: number;
  transferNote?: string;
  aiHighlightHu: string;
  bookingUrl: string;
  tags: string[];
  /** True when the deal is a slightly-over-budget alternative. */
  overBudget?: boolean;
}

export interface DealSearchResult {
  deals: TravelDeal[];
  /** True when live data was unavailable and mock deals were served instead. */
  isFallback: boolean;
}

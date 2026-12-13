export type AirportCode = 'BUD' | 'VIE' | 'BTS';

/** Preferred trade-off between price and comfort, chosen during onboarding. */
export type TravelStyle = 'budget' | 'balanced' | 'comfort';

export type Region = 'europe' | 'asia' | 'middle_east' | 'anywhere';

/** Trip length presets; `custom` uses `DealSearchInput.customNights`. */
export type DurationPreset = 'weekend' | 'short_trip' | 'one_week' | 'two_weeks' | 'custom';

export const CUSTOM_NIGHTS_MIN = 1;
export const CUSTOM_NIGHTS_MAX = 30;

export const TRAVELERS_MIN = 1;
export const TRAVELERS_MAX = 9;

export interface DealSearchInput {
  /** Budget per person. */
  budgetHuf: number;
  origin: AirportCode;
  region: Region;
  duration: DurationPreset;
  /** Exact number of nights (1–30); required when `duration` is `custom`, ignored otherwise. */
  customNights?: number;
  /** Group size (1–9). Missing means 1, as in searches made by older app versions. */
  travelers?: number;
  /**
   * Destination countries picked on the map (Hungarian names, as in the dataset).
   * When set, they replace the region filter. Missing or empty means no country filter.
   */
  countries?: string[];
}

/** Price/comfort tier of a flight option on the same route. */
export type FareTier = 'budget' | 'standard' | 'comfort';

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
  /** Operating airline, e.g. "Wizz Air". Missing on deals saved by older app versions. */
  airlineName?: string;
  /** 0 = direct, 1 = one connection, … */
  stopsCount?: number;
  /** Connection airport IATA code when `stopsCount` > 0. */
  viaAirport?: string;
  fareTier?: FareTier;
  /**
   * Typical round-trip fare on this route (median across carriers), used for the
   * "savings" sort and the "cheaper than usual" hint. Missing on older/live deals.
   */
  typicalFlightPriceHuf?: number;
  /** True when the deal is a nearest-over-budget alternative. */
  overBudget?: boolean;
  /**
   * Group size the per-person prices were calculated for (rooms are shared, two per room).
   * Missing means a solo price, as on deals saved by older app versions.
   */
  travelers?: number;
  /**
   * Exact outbound / return dates (YYYY-MM-DD) of a live fare. The flight link
   * opens these dates, and stay/insurance links use them too. Missing on
   * estimated deals, whose links use a default upcoming Friday.
   */
  departDate?: string;
  returnDate?: string;
}

export interface DealSearchResult {
  deals: TravelDeal[];
  /** True when live data was unavailable and mock deals were served instead. */
  isFallback: boolean;
  /** When the live prices were fetched from the upstream API (ISO 8601). Missing on fallback data. */
  updatedAt?: string;
}

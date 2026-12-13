import type { AirportCode, FareTier } from '../../types/deals';

/**
 * Indicative flight options for the built-in estimate dataset. Prices are
 * typical round-trip economy fares, not live quotes; carriers reflect who
 * commonly serves each route from Budapest, Vienna or Bratislava.
 */

export interface FlightOption {
  airline: string;
  stops: number;
  /** Connection airport when `stops` > 0. */
  via?: string;
  /** Origins this option is offered from. */
  origins: readonly AirportCode[];
  /** Multiplier on the route's base fare. */
  priceFactor: number;
  tier: FareTier;
}

export interface FlightRoute {
  /** Destination IATA code (key into CITY_COST_ESTIMATES). */
  dest: string;
  /** Typical cheapest round-trip fare from Budapest, HUF. */
  baseFareHuf: number;
  options: readonly FlightOption[];
}

const ALL: readonly AirportCode[] = ['BUD', 'VIE', 'BTS'];
const BUD_VIE: readonly AirportCode[] = ['BUD', 'VIE'];
const BUD: readonly AirportCode[] = ['BUD'];
const VIE: readonly AirportCode[] = ['VIE'];
const BUD_BTS: readonly AirportCode[] = ['BUD', 'BTS'];

const opt = (
  airline: string,
  origins: readonly AirportCode[],
  priceFactor: number,
  tier: FareTier,
  stops = 0,
  via?: string,
): FlightOption => ({ airline, origins, priceFactor, tier, stops, via });

// Shorthands for recurring carriers.
const wizz = (origins = BUD_VIE, f = 1) => opt('Wizz Air', origins, f, 'budget');
const ryanair = (origins = ALL, f = 1) => opt('Ryanair', origins, f, 'budget');
const austrianDirect = (f: number) => opt('Austrian', VIE, f, 'standard');
const lufthansa = (f: number, via = 'MUC') => opt('Lufthansa', BUD_VIE, f, 'standard', 1, via);
const turkish = (f: number) => opt('Turkish Airlines', BUD_VIE, f, 'standard', 1, 'IST');
const pegasus = (f: number) => opt('Pegasus', ALL, f, 'budget', 1, 'SAW');
const qatar = (f: number) => opt('Qatar Airways', BUD_VIE, f, 'comfort', 1, 'DOH');
const emirates = (f: number) => opt('Emirates', BUD_VIE, f, 'comfort', 1, 'DXB');
const flydubaiVia = (f: number) => opt('flydubai', BUD_BTS, f, 'budget', 1, 'DXB');

export const FLIGHT_ROUTES: readonly FlightRoute[] = [
  // ---------------------------------------------------------------- Európa
  { dest: 'BRI', baseFareHuf: 34_000, options: [wizz(BUD), ryanair(['BUD', 'BTS', 'VIE'], 0.95), lufthansa(2.6)] },
  { dest: 'NAP', baseFareHuf: 36_000, options: [wizz(), ryanair(['VIE', 'BTS']), austrianDirect(2.1)] },
  { dest: 'FCO', baseFareHuf: 38_000, options: [wizz(), ryanair(['VIE', 'BTS']), opt('ITA Airways', BUD_VIE, 2.0, 'standard')] },
  { dest: 'CTA', baseFareHuf: 42_000, options: [wizz(BUD), ryanair(['VIE', 'BTS'], 0.95), lufthansa(2.3, 'FRA')] },
  { dest: 'TIA', baseFareHuf: 30_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), austrianDirect(2.4)] },
  { dest: 'ATH', baseFareHuf: 48_000, options: [wizz(), ryanair(['VIE', 'BTS'], 0.9), opt('Aegean', BUD_VIE, 1.6, 'standard')] },
  { dest: 'SKG', baseFareHuf: 38_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), opt('Aegean', VIE, 1.9, 'standard')] },
  { dest: 'AGP', baseFareHuf: 62_000, options: [wizz(BUD), ryanair(ALL, 0.95), lufthansa(1.9, 'FRA')] },
  { dest: 'BCN', baseFareHuf: 50_000, options: [wizz(), ryanair(['BTS', 'VIE']), opt('Vueling', VIE, 1.25, 'standard')] },
  { dest: 'VLC', baseFareHuf: 52_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), lufthansa(2.0, 'FRA')] },
  { dest: 'PMI', baseFareHuf: 55_000, options: [ryanair(ALL), opt('Eurowings', BUD_VIE, 1.4, 'standard', 1, 'DUS')] },
  { dest: 'TFS', baseFareHuf: 105_000, options: [wizz(BUD), ryanair(['VIE', 'BTS'], 0.95), opt('Iberia', BUD_VIE, 1.45, 'standard', 1, 'MAD')] },
  { dest: 'LIS', baseFareHuf: 72_000, options: [wizz(BUD), opt('TAP Air Portugal', BUD_VIE, 1.35, 'standard'), ryanair(['VIE', 'BTS'], 1.05)] },
  { dest: 'OPO', baseFareHuf: 66_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), opt('TAP Air Portugal', BUD_VIE, 1.5, 'standard', 1, 'LIS')] },
  { dest: 'FAO', baseFareHuf: 68_000, options: [ryanair(['BUD', 'VIE', 'BTS']), lufthansa(1.9, 'FRA')] },
  { dest: 'MLA', baseFareHuf: 46_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), opt('KM Malta Airlines', VIE, 1.7, 'standard')] },
  { dest: 'SPU', baseFareHuf: 52_000, options: [ryanair(['BUD', 'BTS']), opt('Croatia Airlines', BUD_VIE, 1.6, 'standard', 1, 'ZAG'), austrianDirect(1.8)] },
  { dest: 'LCA', baseFareHuf: 52_000, options: [wizz(BUD), ryanair(['VIE', 'BTS']), austrianDirect(1.9)] },
  { dest: 'IST', baseFareHuf: 62_000, options: [opt('Turkish Airlines', BUD_VIE, 1, 'standard')] },
  { dest: 'SAW', baseFareHuf: 45_000, options: [opt('Pegasus', ALL, 1, 'budget'), wizz(BUD, 1.05)] },
  { dest: 'KUT', baseFareHuf: 30_000, options: [wizz(['BUD', 'VIE'])] },
  { dest: 'TBS', baseFareHuf: 70_000, options: [pegasus(1), turkish(1.35), opt('Georgian Airways', VIE, 1.4, 'standard')] },
  { dest: 'CDG', baseFareHuf: 55_000, options: [wizz(BUD), opt('Air France', BUD_VIE, 1.6, 'standard'), ryanair(['BTS'], 1.05)] },
  { dest: 'NCE', baseFareHuf: 60_000, options: [wizz(BUD), opt('Austrian', VIE, 1.8, 'standard'), lufthansa(2.0, 'MUC')] },
  { dest: 'LTN', baseFareHuf: 42_000, options: [wizz(), ryanair(['BTS', 'BUD'], 1.05), opt('British Airways', BUD_VIE, 2.1, 'standard')] },
  { dest: 'AMS', baseFareHuf: 58_000, options: [opt('KLM', BUD_VIE, 1.45, 'standard'), opt('Transavia', VIE, 1, 'budget'), wizz(BUD, 1.05)] },

  // ------------------------------------------------------------ Közel-Kelet
  {
    dest: 'DXB',
    baseFareHuf: 115_000,
    options: [wizz(BUD), opt('flydubai', BUD_BTS, 1.15, 'standard'), opt('Emirates', BUD_VIE, 1.75, 'comfort'), turkish(1.1)],
  },
  { dest: 'AUH', baseFareHuf: 110_000, options: [wizz(BUD), opt('Etihad', VIE, 1.7, 'comfort'), pegasus(1.05)] },
  { dest: 'DOH', baseFareHuf: 160_000, options: [opt('Qatar Airways', BUD_VIE, 1, 'comfort'), pegasus(0.8), turkish(0.9)] },
  { dest: 'AMM', baseFareHuf: 95_000, options: [wizz(BUD), opt('Royal Jordanian', VIE, 1.55, 'standard'), ryanair(['VIE', 'BTS'], 1.05)] },
  { dest: 'TLV', baseFareHuf: 85_000, options: [wizz(BUD), opt('El Al', BUD_VIE, 1.6, 'standard'), ryanair(['VIE', 'BTS'], 1.05)] },
  { dest: 'HRG', baseFareHuf: 105_000, options: [wizz(BUD), opt('Smartwings', BUD_BTS, 1.05, 'budget'), pegasus(1.15)] },
  { dest: 'SSH', baseFareHuf: 110_000, options: [wizz(BUD), opt('Smartwings', ['BTS'], 1.0, 'budget'), turkish(1.2)] },
  { dest: 'MCT', baseFareHuf: 170_000, options: [turkish(1), qatar(1.1), emirates(1.15), flydubaiVia(0.95)] },

  // ---------------------------------------------------------------- Ázsia
  {
    dest: 'BKK',
    baseFareHuf: 270_000,
    options: [opt('EVA Air', VIE, 1.3, 'comfort'), turkish(1), qatar(1.1), emirates(1.15), flydubaiVia(0.95)],
  },
  { dest: 'HKT', baseFareHuf: 300_000, options: [turkish(1), qatar(1.08), emirates(1.12), flydubaiVia(0.95)] },
  { dest: 'DPS', baseFareHuf: 360_000, options: [qatar(1), emirates(1.05), turkish(1.02), pegasus(0.92)] },
  { dest: 'SGN', baseFareHuf: 300_000, options: [turkish(1), qatar(1.08), emirates(1.12), pegasus(0.93)] },
  { dest: 'HAN', baseFareHuf: 300_000, options: [turkish(1), qatar(1.1), flydubaiVia(0.96), opt('Vietnam Airlines', BUD_VIE, 1.15, 'standard', 1, 'FRA')] },
  { dest: 'KUL', baseFareHuf: 280_000, options: [qatar(1), turkish(1.02), emirates(1.08), pegasus(0.93)] },
  { dest: 'CMB', baseFareHuf: 260_000, options: [qatar(1), emirates(1.06), flydubaiVia(0.92), turkish(1.04)] },
  {
    dest: 'HND',
    baseFareHuf: 340_000,
    options: [opt('ANA', VIE, 1.35, 'comfort'), opt('Austrian', VIE, 1.25, 'standard'), turkish(1), qatar(1.08), lufthansa(1.15, 'FRA')],
  },
  { dest: 'ICN', baseFareHuf: 320_000, options: [opt('Korean Air', VIE, 1.3, 'comfort'), turkish(1), qatar(1.1), pegasus(0.92)] },
  { dest: 'PVG', baseFareHuf: 230_000, options: [opt('China Eastern', BUD, 1, 'standard'), turkish(1.12), lufthansa(1.25, 'FRA')] },
  { dest: 'PEK', baseFareHuf: 220_000, options: [opt('Air China', BUD, 1, 'standard'), turkish(1.15), qatar(1.25)] },
  { dest: 'SIN', baseFareHuf: 330_000, options: [qatar(1), emirates(1.05), turkish(1.02), lufthansa(1.2, 'FRA')] },
  { dest: 'TPE', baseFareHuf: 290_000, options: [opt('EVA Air', VIE, 1.2, 'comfort'), turkish(1), emirates(1.1)] },
  { dest: 'MLE', baseFareHuf: 330_000, options: [qatar(1), emirates(1.05), turkish(1.0), flydubaiVia(0.94)] },
];

/** Long-haul fares from Vienna are a bit cheaper (more competition); Bratislava is low-cost driven. */
export const ORIGIN_FARE_FACTOR: Record<AirportCode, { budget: number; other: number }> = {
  BUD: { budget: 1, other: 1 },
  VIE: { budget: 1.04, other: 0.96 },
  BTS: { budget: 0.92, other: 1.05 },
};

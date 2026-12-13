import type { AirportCode, Region } from '../../types/deals';
import { CITY_COST_ESTIMATES } from './cityCostEstimates';

/** Longitude/latitude in degrees. */
export interface GeoPoint {
  lon: number;
  lat: number;
}

/** Airport positions for every destination in the estimate dataset (approximate, for the picker map). */
export const HUB_COORDS: Readonly<Record<string, GeoPoint>> = {
  // Európa
  BRI: { lon: 16.76, lat: 41.14 },
  NAP: { lon: 14.29, lat: 40.88 },
  FCO: { lon: 12.25, lat: 41.8 },
  CTA: { lon: 15.07, lat: 37.47 },
  TIA: { lon: 19.72, lat: 41.41 },
  ATH: { lon: 23.94, lat: 37.94 },
  SKG: { lon: 22.97, lat: 40.52 },
  AGP: { lon: -4.5, lat: 36.67 },
  BCN: { lon: 2.08, lat: 41.3 },
  VLC: { lon: -0.48, lat: 39.49 },
  PMI: { lon: 2.74, lat: 39.55 },
  TFS: { lon: -16.57, lat: 28.04 },
  LIS: { lon: -9.13, lat: 38.77 },
  OPO: { lon: -8.68, lat: 41.24 },
  FAO: { lon: -7.97, lat: 37.01 },
  MLA: { lon: 14.48, lat: 35.86 },
  SPU: { lon: 16.3, lat: 43.54 },
  LCA: { lon: 33.62, lat: 34.88 },
  IST: { lon: 28.75, lat: 41.26 },
  SAW: { lon: 29.31, lat: 40.9 },
  KUT: { lon: 42.48, lat: 42.18 },
  TBS: { lon: 44.95, lat: 41.67 },
  CDG: { lon: 2.55, lat: 49.01 },
  NCE: { lon: 7.21, lat: 43.66 },
  LTN: { lon: -0.37, lat: 51.87 },
  AMS: { lon: 4.76, lat: 52.31 },
  // Közel-Kelet
  DXB: { lon: 55.36, lat: 25.25 },
  AUH: { lon: 54.65, lat: 24.43 },
  DOH: { lon: 51.61, lat: 25.27 },
  AMM: { lon: 35.99, lat: 31.72 },
  TLV: { lon: 34.89, lat: 32.01 },
  HRG: { lon: 33.8, lat: 27.18 },
  SSH: { lon: 34.39, lat: 27.98 },
  MCT: { lon: 58.28, lat: 23.59 },
  // Ázsia
  BKK: { lon: 100.75, lat: 13.69 },
  HKT: { lon: 98.32, lat: 8.11 },
  DPS: { lon: 115.17, lat: -8.75 },
  SGN: { lon: 106.66, lat: 10.82 },
  HAN: { lon: 105.81, lat: 21.22 },
  KUL: { lon: 101.71, lat: 2.75 },
  CMB: { lon: 79.88, lat: 7.18 },
  HND: { lon: 139.78, lat: 35.55 },
  ICN: { lon: 126.45, lat: 37.46 },
  PVG: { lon: 121.81, lat: 31.14 },
  PEK: { lon: 116.58, lat: 40.08 },
  SIN: { lon: 103.99, lat: 1.36 },
  TPE: { lon: 121.23, lat: 25.08 },
  MLE: { lon: 73.53, lat: 4.19 },
};

export const ORIGIN_COORDS: Readonly<Record<AirportCode, GeoPoint>> = {
  BUD: { lon: 19.26, lat: 47.44 },
  VIE: { lon: 16.57, lat: 48.11 },
  BTS: { lon: 17.21, lat: 48.17 },
};

/** Flag emoji per country, keyed by the Hungarian names used in the dataset. */
export const COUNTRY_FLAGS: Readonly<Record<string, string>> = {
  Olaszország: '🇮🇹',
  Albánia: '🇦🇱',
  Görögország: '🇬🇷',
  Spanyolország: '🇪🇸',
  Portugália: '🇵🇹',
  Málta: '🇲🇹',
  Horvátország: '🇭🇷',
  Ciprus: '🇨🇾',
  Törökország: '🇹🇷',
  Grúzia: '🇬🇪',
  Franciaország: '🇫🇷',
  'Egyesült Királyság': '🇬🇧',
  Hollandia: '🇳🇱',
  'Egyesült Arab Emírségek': '🇦🇪',
  Katar: '🇶🇦',
  Jordánia: '🇯🇴',
  Izrael: '🇮🇱',
  Egyiptom: '🇪🇬',
  Omán: '🇴🇲',
  Thaiföld: '🇹🇭',
  Indonézia: '🇮🇩',
  Vietnám: '🇻🇳',
  Malajzia: '🇲🇾',
  'Srí Lanka': '🇱🇰',
  Japán: '🇯🇵',
  'Dél-Korea': '🇰🇷',
  Kína: '🇨🇳',
  Szingapúr: '🇸🇬',
  Tajvan: '🇹🇼',
  'Maldív-szigetek': '🇲🇻',
};

export interface DestinationHub extends GeoPoint {
  iata: string;
  city: string;
}

export interface DestinationCountry {
  /** Hungarian country name, the value stored in `DealSearchInput.countries`. */
  name: string;
  flag: string;
  region: Exclude<Region, 'anywhere'>;
  hubs: DestinationHub[];
}

/** Every country the app has deals for, in dataset order (grouped by region), with its airports. */
export const DESTINATION_COUNTRIES: readonly DestinationCountry[] = (() => {
  const byName = new Map<string, DestinationCountry>();
  for (const [iata, city] of Object.entries(CITY_COST_ESTIMATES)) {
    const coords = HUB_COORDS[iata];
    if (!coords) continue;
    let country = byName.get(city.countryHu);
    if (!country) {
      country = { name: city.countryHu, flag: COUNTRY_FLAGS[city.countryHu] ?? '🏳️', region: city.region, hubs: [] };
      byName.set(city.countryHu, country);
    }
    // Two airports in one city (IST + SAW) collapse into a single pin.
    if (!country.hubs.some((hub) => hub.city === city.cityHu)) country.hubs.push({ iata, city: city.cityHu, ...coords });
  }
  return [...byName.values()];
})();

export const DESTINATION_COUNTRY_NAMES: readonly string[] = DESTINATION_COUNTRIES.map((c) => c.name);

const KNOWN_COUNTRIES = new Set(DESTINATION_COUNTRY_NAMES);
export const isKnownCountry = (name: string): boolean => KNOWN_COUNTRIES.has(name);

export const getDestinationCountry = (name: string): DestinationCountry | undefined =>
  DESTINATION_COUNTRIES.find((c) => c.name === name);

export const countryFlag = (name: string): string => COUNTRY_FLAGS[name] ?? '🏳️';

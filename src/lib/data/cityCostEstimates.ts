import type { AirportCode, Region } from '../../types/deals';

export interface CityCostEstimate {
  cityHu: string;
  countryHu: string;
  region: Exclude<Region, 'anywhere'>;
  /** Budget double room / small apartment, per night. */
  avgStayPerNightHuf: number;
  /** Food, local transport and a few sights, per day. */
  avgDailySpendHuf: number;
  tags: string[];
}

/** Rough budget-traveller estimates, keyed by destination IATA code. */
export const CITY_COST_ESTIMATES: Readonly<Record<string, CityCostEstimate>> = {
  // Európa
  BRI: { cityHu: 'Bari', countryHu: 'Olaszország', region: 'europe', avgStayPerNightHuf: 22_000, avgDailySpendHuf: 15_000, tags: ['tengerpart', 'gasztro', 'olcsó kaja'] },
  NAP: { cityHu: 'Nápoly', countryHu: 'Olaszország', region: 'europe', avgStayPerNightHuf: 24_000, avgDailySpendHuf: 16_000, tags: ['pizza', 'városnézés', 'Amalfi-part'] },
  FCO: { cityHu: 'Róma', countryHu: 'Olaszország', region: 'europe', avgStayPerNightHuf: 32_000, avgDailySpendHuf: 20_000, tags: ['városnézés', 'kultúra', 'gasztro'] },
  TIA: { cityHu: 'Tirana', countryHu: 'Albánia', region: 'europe', avgStayPerNightHuf: 16_000, avgDailySpendHuf: 12_000, tags: ['városnézés', 'szuper olcsó', 'olcsó kaja'] },
  ATH: { cityHu: 'Athén', countryHu: 'Görögország', region: 'europe', avgStayPerNightHuf: 26_000, avgDailySpendHuf: 18_000, tags: ['kultúra', 'tengerpart', 'városnézés'] },
  SKG: { cityHu: 'Thesszaloniki', countryHu: 'Görögország', region: 'europe', avgStayPerNightHuf: 20_000, avgDailySpendHuf: 14_000, tags: ['gasztro', 'tengerpart', 'olcsó kaja'] },
  AGP: { cityHu: 'Malaga', countryHu: 'Spanyolország', region: 'europe', avgStayPerNightHuf: 27_000, avgDailySpendHuf: 19_000, tags: ['tengerpart', 'napsütés', 'tapas'] },
  BCN: { cityHu: 'Barcelona', countryHu: 'Spanyolország', region: 'europe', avgStayPerNightHuf: 34_000, avgDailySpendHuf: 22_000, tags: ['városnézés', 'tengerpart', 'építészet'] },
  VLC: { cityHu: 'Valencia', countryHu: 'Spanyolország', region: 'europe', avgStayPerNightHuf: 26_000, avgDailySpendHuf: 18_000, tags: ['tengerpart', 'paella', 'városnézés'] },
  PMI: { cityHu: 'Palma de Mallorca', countryHu: 'Spanyolország', region: 'europe', avgStayPerNightHuf: 32_000, avgDailySpendHuf: 21_000, tags: ['tengerpart', 'sziget', 'napsütés'] },
  TFS: { cityHu: 'Tenerife', countryHu: 'Spanyolország', region: 'europe', avgStayPerNightHuf: 28_000, avgDailySpendHuf: 20_000, tags: ['téli napfény', 'túrázás', 'tengerpart'] },
  LIS: { cityHu: 'Lisszabon', countryHu: 'Portugália', region: 'europe', avgStayPerNightHuf: 30_000, avgDailySpendHuf: 22_000, tags: ['városnézés', 'óceán', 'gasztro'] },
  OPO: { cityHu: 'Porto', countryHu: 'Portugália', region: 'europe', avgStayPerNightHuf: 24_000, avgDailySpendHuf: 17_000, tags: ['borkóstoló', 'városnézés', 'óceán'] },
  MLA: { cityHu: 'Valletta', countryHu: 'Málta', region: 'europe', avgStayPerNightHuf: 28_000, avgDailySpendHuf: 19_000, tags: ['sziget', 'búvárkodás', 'történelem'] },
  SPU: { cityHu: 'Split', countryHu: 'Horvátország', region: 'europe', avgStayPerNightHuf: 28_000, avgDailySpendHuf: 18_000, tags: ['tengerpart', 'szigetek', 'óváros'] },
  LCA: { cityHu: 'Lárnaka', countryHu: 'Ciprus', region: 'europe', avgStayPerNightHuf: 26_000, avgDailySpendHuf: 18_000, tags: ['tengerpart', 'téli napfény'] },
  IST: { cityHu: 'Isztambul', countryHu: 'Törökország', region: 'europe', avgStayPerNightHuf: 21_000, avgDailySpendHuf: 15_000, tags: ['városnézés', 'bazárok', 'olcsó kaja'] },
  SAW: { cityHu: 'Isztambul', countryHu: 'Törökország', region: 'europe', avgStayPerNightHuf: 21_000, avgDailySpendHuf: 15_000, tags: ['városnézés', 'bazárok', 'olcsó kaja'] },
  KUT: { cityHu: 'Kutaiszi', countryHu: 'Grúzia', region: 'europe', avgStayPerNightHuf: 12_000, avgDailySpendHuf: 10_000, tags: ['hegyek', 'szuper olcsó', 'bor'] },
  TBS: { cityHu: 'Tbiliszi', countryHu: 'Grúzia', region: 'europe', avgStayPerNightHuf: 14_000, avgDailySpendHuf: 11_000, tags: ['városnézés', 'bor', 'olcsó kaja'] },

  // Közel-Kelet
  DXB: { cityHu: 'Dubaj', countryHu: 'Egyesült Arab Emírségek', region: 'middle_east', avgStayPerNightHuf: 30_000, avgDailySpendHuf: 22_000, tags: ['téli napfény', 'tengerpart', 'felhőkarcolók'] },
  AUH: { cityHu: 'Abu-Dzabi', countryHu: 'Egyesült Arab Emírségek', region: 'middle_east', avgStayPerNightHuf: 30_000, avgDailySpendHuf: 22_000, tags: ['kultúra', 'téli napfény'] },
  DOH: { cityHu: 'Doha', countryHu: 'Katar', region: 'middle_east', avgStayPerNightHuf: 34_000, avgDailySpendHuf: 22_000, tags: ['modern város', 'téli napfény'] },
  AMM: { cityHu: 'Ammán', countryHu: 'Jordánia', region: 'middle_east', avgStayPerNightHuf: 21_000, avgDailySpendHuf: 17_000, tags: ['kaland', 'történelem', 'Petra'] },
  TLV: { cityHu: 'Tel-Aviv', countryHu: 'Izrael', region: 'middle_east', avgStayPerNightHuf: 40_000, avgDailySpendHuf: 26_000, tags: ['tengerpart', 'éjszakai élet'] },
  HRG: { cityHu: 'Hurghada', countryHu: 'Egyiptom', region: 'middle_east', avgStayPerNightHuf: 15_000, avgDailySpendHuf: 12_000, tags: ['búvárkodás', 'téli napfény', 'all inclusive'] },
  SSH: { cityHu: 'Sarm es-Sejk', countryHu: 'Egyiptom', region: 'middle_east', avgStayPerNightHuf: 16_000, avgDailySpendHuf: 12_000, tags: ['búvárkodás', 'tengerpart', 'téli napfény'] },

  // Ázsia
  BKK: { cityHu: 'Bangkok', countryHu: 'Thaiföld', region: 'asia', avgStayPerNightHuf: 15_000, avgDailySpendHuf: 14_000, tags: ['egzotikus', 'street food', 'olcsó kaja'] },
  HKT: { cityHu: 'Phuket', countryHu: 'Thaiföld', region: 'asia', avgStayPerNightHuf: 18_000, avgDailySpendHuf: 14_000, tags: ['tengerpart', 'egzotikus', 'szigetek'] },
  DPS: { cityHu: 'Bali', countryHu: 'Indonézia', region: 'asia', avgStayPerNightHuf: 16_000, avgDailySpendHuf: 13_000, tags: ['egzotikus', 'tengerpart', 'szörf'] },
  SGN: { cityHu: 'Ho Si Minh-város', countryHu: 'Vietnám', region: 'asia', avgStayPerNightHuf: 12_000, avgDailySpendHuf: 10_000, tags: ['street food', 'szuper olcsó', 'nyüzsgés'] },
  HAN: { cityHu: 'Hanoi', countryHu: 'Vietnám', region: 'asia', avgStayPerNightHuf: 12_000, avgDailySpendHuf: 10_000, tags: ['street food', 'Ha Long-öböl', 'szuper olcsó'] },
  KUL: { cityHu: 'Kuala Lumpur', countryHu: 'Malajzia', region: 'asia', avgStayPerNightHuf: 14_000, avgDailySpendHuf: 11_000, tags: ['városnézés', 'olcsó kaja', 'modern város'] },
  CMB: { cityHu: 'Colombo', countryHu: 'Srí Lanka', region: 'asia', avgStayPerNightHuf: 14_000, avgDailySpendHuf: 12_000, tags: ['egzotikus', 'tengerpart', 'teaültetvények'] },
};

export function getCityCostEstimate(iata: string): CityCostEstimate | undefined {
  return CITY_COST_ESTIMATES[iata.toUpperCase()];
}

interface OriginTransfer {
  /** Round-trip ground transfer from Budapest. */
  costHuf: number;
  noteHu?: string;
}

const ORIGIN_TRANSFERS: Record<AirportCode, OriginTransfer> = {
  BUD: { costHuf: 0 },
  VIE: {
    costHuf: 7_500,
    noteHu: 'Budapestről kb. 2,5 óra vonattal vagy busszal Bécs-Schwechatig, oda-vissza kb. 7500 Ft-tól.',
  },
  BTS: {
    costHuf: 6_500,
    noteHu: 'Budapestről kb. 2,5 óra busszal Pozsonyig, oda-vissza kb. 6500 Ft-tól.',
  },
};

export function getOriginTransferCostHuf(origin: AirportCode): number {
  return ORIGIN_TRANSFERS[origin].costHuf;
}

export function getOriginTransferNote(origin: AirportCode): string | undefined {
  return ORIGIN_TRANSFERS[origin].noteHu;
}

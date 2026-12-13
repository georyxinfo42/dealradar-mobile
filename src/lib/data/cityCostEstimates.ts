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
  /** One short Hungarian sentence shown as the deal insight. */
  pitchHu: string;
}

type Entry = [
  cityHu: string,
  countryHu: string,
  region: CityCostEstimate['region'],
  stay: number,
  daily: number,
  tags: string[],
  pitchHu: string,
];

/** Rough budget-traveller estimates, keyed by destination IATA code. */
const ENTRIES: Record<string, Entry> = {
  // Európa
  BRI: ['Bari', 'Olaszország', 'europe', 22_000, 15_000, ['tengerpart', 'gasztro', 'olcsó kaja'], 'Óváros, tenger és olcsó focaccia.'],
  NAP: ['Nápoly', 'Olaszország', 'europe', 24_000, 16_000, ['pizza', 'városnézés', 'Amalfi-part'], 'Pizza a hazájában, Amalfi-part egy buszútra.'],
  FCO: ['Róma', 'Olaszország', 'europe', 32_000, 20_000, ['városnézés', 'kultúra', 'gasztro'], 'Ókor minden sarkon, gelato fillérekért.'],
  CTA: ['Catania', 'Olaszország', 'europe', 22_000, 15_000, ['Etna', 'street food', 'tengerpart'], 'Etna-túra reggel, szicíliai street food este.'],
  TIA: ['Tirana', 'Albánia', 'europe', 16_000, 12_000, ['városnézés', 'szuper olcsó', 'olcsó kaja'], 'Európa egyik legolcsóbb fővárosa.'],
  ATH: ['Athén', 'Görögország', 'europe', 26_000, 18_000, ['kultúra', 'tengerpart', 'városnézés'], 'Akropolisz reggel, strand délután.'],
  SKG: ['Thesszaloniki', 'Görögország', 'europe', 20_000, 14_000, ['gasztro', 'tengerpart', 'olcsó kaja'], 'Görög gasztrofőváros tengerparti sétánnyal.'],
  AGP: ['Malaga', 'Spanyolország', 'europe', 27_000, 19_000, ['tengerpart', 'napsütés', 'tapas'], 'Egész évben napsütés és tapasbárok.'],
  BCN: ['Barcelona', 'Spanyolország', 'europe', 34_000, 22_000, ['városnézés', 'tengerpart', 'építészet'], 'Gaudí, városi strand és késői tapas.'],
  VLC: ['Valencia', 'Spanyolország', 'europe', 26_000, 18_000, ['tengerpart', 'paella', 'városnézés'], 'Paella a hazájában, széles városi strand.'],
  PMI: ['Palma de Mallorca', 'Spanyolország', 'europe', 32_000, 21_000, ['tengerpart', 'sziget', 'napsütés'], 'Rejtett öblök és kristálytiszta víz.'],
  TFS: ['Tenerife', 'Spanyolország', 'europe', 28_000, 20_000, ['téli napfény', 'túrázás', 'tengerpart'], 'Télen is 22 fok, vulkántúra a Teidére.'],
  LIS: ['Lisszabon', 'Portugália', 'europe', 30_000, 22_000, ['városnézés', 'óceán', 'gasztro'], 'Villamosok, kilátók és pastel de nata.'],
  OPO: ['Porto', 'Portugália', 'europe', 24_000, 17_000, ['borkóstoló', 'városnézés', 'óceán'], 'Portói bor a Douro partján.'],
  FAO: ['Faro', 'Portugália', 'europe', 24_000, 17_000, ['tengerpart', 'sziklás öblök', 'napsütés'], 'Az Algarve sziklás öblei, olcsó tenger gyümölcsei.'],
  MLA: ['Valletta', 'Málta', 'europe', 28_000, 19_000, ['sziget', 'búvárkodás', 'történelem'], 'Kompakt szigetország, búvárparadicsom.'],
  SPU: ['Split', 'Horvátország', 'europe', 28_000, 18_000, ['tengerpart', 'szigetek', 'óváros'], 'Római palota az óvárosban, szigetek komppal.'],
  LCA: ['Lárnaka', 'Ciprus', 'europe', 26_000, 18_000, ['tengerpart', 'téli napfény'], 'Téli napfény pálmafás tengerparttal.'],
  IST: ['Isztambul', 'Törökország', 'europe', 21_000, 15_000, ['városnézés', 'bazárok', 'olcsó kaja'], 'Bazárok, Boszporusz és utcai kaja.'],
  SAW: ['Isztambul', 'Törökország', 'europe', 21_000, 15_000, ['városnézés', 'bazárok', 'olcsó kaja'], 'Két kontinens egy hétvégén.'],
  KUT: ['Kutaiszi', 'Grúzia', 'europe', 12_000, 10_000, ['hegyek', 'szuper olcsó', 'bor'], 'Szuper olcsó kapu a grúz hegyekhez.'],
  TBS: ['Tbiliszi', 'Grúzia', 'europe', 14_000, 11_000, ['városnézés', 'bor', 'olcsó kaja'], 'Kénes fürdők, bor és olcsó vacsorák.'],
  CDG: ['Párizs', 'Franciaország', 'europe', 40_000, 25_000, ['városnézés', 'kultúra', 'gasztro'], 'Klasszikus városlátogatás, sok ingyenes múzeumnappal.'],
  NCE: ['Nizza', 'Franciaország', 'europe', 34_000, 22_000, ['Riviéra', 'tengerpart'], 'Francia Riviéra, Monaco egy buszútra.'],
  LTN: ['London', 'Egyesült Királyság', 'europe', 45_000, 28_000, ['városnézés', 'ingyenes múzeumok'], 'Ingyenes múzeumok és piacok minden negyedben.'],
  AMS: ['Amszterdam', 'Hollandia', 'europe', 42_000, 25_000, ['csatornák', 'múzeumok', 'bicikli'], 'Csatornák, biciklik és világhírű múzeumok.'],

  // Közel-Kelet
  DXB: ['Dubaj', 'Egyesült Arab Emírségek', 'middle_east', 30_000, 22_000, ['téli napfény', 'tengerpart', 'felhőkarcolók'], 'Téli napfény, felhőkarcolók, ingyenes strandok.'],
  AUH: ['Abu-Dzabi', 'Egyesült Arab Emírségek', 'middle_east', 30_000, 22_000, ['kultúra', 'téli napfény'], 'Sejk Zájed-mecset és Louvre, nyugodt tempóban.'],
  DOH: ['Doha', 'Katar', 'middle_east', 34_000, 22_000, ['modern város', 'téli napfény'], 'Modern múzeumok és sivatagi dűnék.'],
  AMM: ['Ammán', 'Jordánia', 'middle_east', 21_000, 17_000, ['kaland', 'történelem', 'Petra'], 'Kiindulópont Petrához és a Holt-tengerhez.'],
  TLV: ['Tel-Aviv', 'Izrael', 'middle_east', 40_000, 26_000, ['tengerpart', 'éjszakai élet'], 'Bauhaus-negyed, strand és pezsgő éjszakák.'],
  HRG: ['Hurghada', 'Egyiptom', 'middle_east', 15_000, 12_000, ['búvárkodás', 'téli napfény', 'all inclusive'], 'Vörös-tengeri búvárkodás, olcsó all inclusive.'],
  SSH: ['Sarm es-Sejk', 'Egyiptom', 'middle_east', 16_000, 12_000, ['búvárkodás', 'tengerpart', 'téli napfény'], 'Korallzátonyok közvetlenül a parton.'],
  MCT: ['Maszkat', 'Omán', 'middle_east', 30_000, 20_000, ['fjordok', 'erődök', 'téli napfény'], 'Fjordok, erődök és nyugodt arab hangulat.'],

  // Ázsia
  BKK: ['Bangkok', 'Thaiföld', 'asia', 15_000, 14_000, ['egzotikus', 'street food', 'olcsó kaja'], 'Drága járat, de a napi költség itt a legkisebb.'],
  HKT: ['Phuket', 'Thaiföld', 'asia', 18_000, 14_000, ['tengerpart', 'egzotikus', 'szigetek'], 'Szigetközi hajókázás és olcsó tengerparti bungalók.'],
  DPS: ['Bali', 'Indonézia', 'asia', 16_000, 13_000, ['egzotikus', 'tengerpart', 'szörf'], 'Rizsteraszok, templomok és meglepően olcsó villák.'],
  SGN: ['Ho Si Minh-város', 'Vietnám', 'asia', 12_000, 10_000, ['street food', 'szuper olcsó', 'nyüzsgés'], 'Robogók, street food és szuper olcsó napok.'],
  HAN: ['Hanoi', 'Vietnám', 'asia', 12_000, 10_000, ['street food', 'Ha Long-öböl', 'szuper olcsó'], 'Óváros, phở és kirándulás a Ha Long-öbölbe.'],
  KUL: ['Kuala Lumpur', 'Malajzia', 'asia', 14_000, 11_000, ['városnézés', 'olcsó kaja', 'modern város'], 'Petronas-tornyok és hawker-kaja aprópénzért.'],
  CMB: ['Colombo', 'Srí Lanka', 'asia', 14_000, 12_000, ['egzotikus', 'tengerpart', 'teaültetvények'], 'Teaültetvények, elefántok és óceánpart.'],
  HND: ['Tokió', 'Japán', 'asia', 35_000, 22_000, ['városnézés', 'gasztro', 'kultúra'], 'Neonfények, templomok és olcsó ramen.'],
  ICN: ['Szöul', 'Dél-Korea', 'asia', 30_000, 20_000, ['K-food', 'paloták', 'éjszakai élet'], 'Piaci K-food, paloták és éjszakai nyüzsgés.'],
  PVG: ['Sanghaj', 'Kína', 'asia', 26_000, 18_000, ['modern város', 'gasztro'], 'Futurisztikus látkép és régi vízi városok.'],
  PEK: ['Peking', 'Kína', 'asia', 24_000, 16_000, ['történelem', 'Nagy Fal'], 'Nagy Fal és Tiltott Város egy úton.'],
  SIN: ['Szingapúr', 'Szingapúr', 'asia', 45_000, 24_000, ['modern város', 'hawker-kaja'], 'Hawker-központok és kertek a város közepén.'],
  TPE: ['Tajpej', 'Tajvan', 'asia', 24_000, 15_000, ['éjszakai piacok', 'hegyek', 'gasztro'], 'Éjszakai piacok és hegyi teaházak.'],
  MLE: ['Maldív-szigetek', 'Maldív-szigetek', 'asia', 42_000, 22_000, ['tengerpart', 'búvárkodás', 'luxus olcsón'], 'Guesthouse-szigeteken is megfizethető paradicsom.'],
};

export const CITY_COST_ESTIMATES: Readonly<Record<string, CityCostEstimate>> = Object.fromEntries(
  Object.entries(ENTRIES).map(([iata, [cityHu, countryHu, region, stay, daily, tags, pitchHu]]) => [
    iata,
    { cityHu, countryHu, region, avgStayPerNightHuf: stay, avgDailySpendHuf: daily, tags, pitchHu },
  ]),
);

export function getCityCostEstimate(iata: string): CityCostEstimate | undefined {
  return CITY_COST_ESTIMATES[iata.toUpperCase()];
}

/** Weekly/monthly rates make long stays cheaper per night. */
export function stayDiscountFactor(nights: number): number {
  if (nights >= 21) return 0.8;
  if (nights >= 14) return 0.85;
  if (nights >= 7) return 0.92;
  return 1;
}

/** Stay + daily spend for a trip of `nights` in `city`, rounded to 1000 Ft. */
export function estimateLocalCosts(city: CityCostEstimate, nights: number): { stayTotalHuf: number; dailySpendTotalHuf: number } {
  const round = (n: number) => Math.round(n / 1000) * 1000;
  return {
    stayTotalHuf: round(city.avgStayPerNightHuf * nights * stayDiscountFactor(nights)),
    dailySpendTotalHuf: round(city.avgDailySpendHuf * nights),
  };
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

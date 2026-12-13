/**
 * Short, scannable travel essentials per destination country (keyed by the
 * Hungarian country names used across the dataset), written for Hungarian / EU
 * citizens. Entry rules change: the UI always tells users to double-check
 * before travelling, and nothing here is presented as legal advice.
 */

export interface DestinationEssentials {
  bestSeason: string;
  money: string;
  entry: string;
}

const EURO_CARD = 'Euró. Kártya szinte mindenhol megy; a terminálon mindig euróban fizess, ne forintban.';
const SCHENGEN = 'Schengen: személyi igazolvány is elég, útlevél nem kell.';

const BY_COUNTRY: Readonly<Record<string, DestinationEssentials>> = {
  Olaszország: { bestSeason: 'Május–június és szeptember–október', money: EURO_CARD, entry: SCHENGEN },
  Görögország: { bestSeason: 'Május–június és szeptember–október', money: EURO_CARD, entry: SCHENGEN },
  Spanyolország: { bestSeason: 'Április–június és szeptember–október', money: EURO_CARD, entry: SCHENGEN },
  Portugália: { bestSeason: 'Április–október', money: EURO_CARD, entry: SCHENGEN },
  Málta: { bestSeason: 'Április–június és szeptember–november', money: EURO_CARD, entry: SCHENGEN },
  Horvátország: { bestSeason: 'Június–szeptember', money: EURO_CARD, entry: SCHENGEN },
  Franciaország: { bestSeason: 'Április–június és szeptember–október', money: EURO_CARD, entry: SCHENGEN },
  Hollandia: { bestSeason: 'Április–május (tulipán) és június–szeptember', money: EURO_CARD, entry: SCHENGEN },
  Ciprus: {
    bestSeason: 'Április–november, télen is enyhe',
    money: EURO_CARD,
    entry: 'EU-tag: személyi igazolvány is elég.',
  },
  Albánia: {
    bestSeason: 'Május–szeptember',
    money: 'Lek (ALL). Sok helyen csak készpénz; az euró nem mindenhol jó.',
    entry: 'Személyi igazolvánnyal is beutazható, 90 napig vízummentes.',
  },
  Törökország: {
    bestSeason: 'Április–május és szeptember–november',
    money: 'Török líra (TRY). Kártya a városban működik, a bazárban jól jön a készpénz.',
    entry: 'Útlevél ajánlott (legalább 150 napig érvényes); 90 napig vízummentes.',
  },
  Grúzia: {
    bestSeason: 'Május–október',
    money: 'Lari (GEL). Kártya a városban, vidéken készpénz.',
    entry: 'Személyi igazolvánnyal is beutazható, vízum nem kell.',
  },
  'Egyesült Királyság': {
    bestSeason: 'Május–szeptember',
    money: 'Font (GBP). Szinte minden érintéses kártyával fizethető, a tömegközlekedés is.',
    entry: 'Útlevél és online ETA beutazási engedély kell, indulás előtt igényeld.',
  },
  'Egyesült Arab Emírségek': {
    bestSeason: 'November–március',
    money: 'Dirham (AED). Kártya szinte mindenhol.',
    entry: 'Útlevél (min. 6 hónapig érvényes); vízum érkezéskor ingyenes.',
  },
  Katar: {
    bestSeason: 'November–március',
    money: 'Katari riál (QAR). Kártya szinte mindenhol.',
    entry: 'Útlevél (min. 6 hónapig érvényes); rövid turistaútra vízummentes.',
  },
  Jordánia: {
    bestSeason: 'Március–május és október–november',
    money: 'Jordán dinár (JOD). Petrán és vidéken legyen nálad készpénz.',
    entry: 'Útlevél; vízum érkezéskor. A Jordan Pass a vízumdíjat és Petrát is fedezi.',
  },
  Izrael: {
    bestSeason: 'Április–június és szeptember–november',
    money: 'Sékel (ILS). Kártya szinte mindenhol.',
    entry: 'Útlevél és online ETA-IL engedély kell indulás előtt. Nézd meg az aktuális utazási tanácsokat.',
  },
  Egyiptom: {
    bestSeason: 'Október–május, a tenger egész évben fürdésre jó',
    money: 'Egyiptomi font (EGP). Borravalóhoz vigyél kis címletű eurót vagy dollárt.',
    entry: 'Útlevél; vízum online vagy érkezéskor (kb. 25 USD).',
  },
  Omán: {
    bestSeason: 'Október–március',
    money: 'Ománi riál (OMR). Kártya a városban, vidéken készpénz.',
    entry: 'Útlevél (min. 6 hónapig érvényes); rövid turistaútra vízummentes.',
  },
  Thaiföld: {
    bestSeason: 'November–március',
    money: 'Baht (THB). Készpénz a piacon; az ATM-díj magas, ritkán, nagyobb összeget vegyél fel.',
    entry: 'Útlevél; rövid útra vízummentes. Érkezés előtt töltsd ki az online érkezési kártyát.',
  },
  Indonézia: {
    bestSeason: 'Április–október (száraz évszak)',
    money: 'Rúpia (IDR). Sok a készpénzes hely; a bali turistaadót online is fizetheted.',
    entry: 'Útlevél; vízum online (e-VOA) vagy érkezéskor.',
  },
  Vietnám: {
    bestSeason: 'Északon október–április, délen december–április',
    money: 'Dong (VND). Főleg készpénz; a nagy címletekkel vigyázz, sok a nulla.',
    entry: 'Útlevél és online e-vízum kell, indulás előtt intézd.',
  },
  Malajzia: {
    bestSeason: 'Egész évben; május–július a legszárazabb',
    money: 'Ringgit (MYR). Kártya a városban, a hawker-standoknál készpénz.',
    entry: 'Útlevél; 90 napig vízummentes. Érkezés előtt online érkezési kártya (MDAC).',
  },
  'Srí Lanka': {
    bestSeason: 'December–március (nyugati és déli part)',
    money: 'Srí Lanka-i rúpia (LKR). Vidéken főleg készpénz.',
    entry: 'Útlevél és online ETA beutazási engedély kell.',
  },
  Japán: {
    bestSeason: 'Március–május és október–november',
    money: 'Jen (JPY). Még sok a készpénzes hely; a konbini ATM-ek külföldi kártyát is elfogadnak.',
    entry: 'Útlevél; 90 napig vízummentes.',
  },
  'Dél-Korea': {
    bestSeason: 'Április–június és szeptember–november',
    money: 'Von (KRW). Kártya szinte mindenhol.',
    entry: 'Útlevél; 90 napig vízummentes. A K-ETA szükségességét indulás előtt ellenőrizd.',
  },
  Kína: {
    bestSeason: 'Április–május és szeptember–október',
    money: 'Jüan (CNY). Alipay vagy WeChat Pay külföldi kártyával a legkényelmesebb.',
    entry: 'Útlevél; rövid turistaútra jelenleg vízummentes (ideiglenes kedvezmény, ellenőrizd).',
  },
  Szingapúr: {
    bestSeason: 'Egész évben; február–április szárazabb',
    money: 'Szingapúri dollár (SGD). Érintéses kártya mindenhol, a metrón is.',
    entry: 'Útlevél; vízummentes. Érkezés előtt 3 napon belül online SG Arrival Card.',
  },
  Tajvan: {
    bestSeason: 'Október–április',
    money: 'Tajvani dollár (TWD). Az éjszakai piacokon készpénz kell.',
    entry: 'Útlevél; 90 napig vízummentes.',
  },
  'Maldív-szigetek': {
    bestSeason: 'November–április',
    money: 'Rufiyaa (MVR), de az amerikai dollár szinte mindenhol jó.',
    entry: 'Útlevél; ingyenes vízum érkezéskor. Indulás előtt online IMUGA-nyilatkozat.',
  },
};

/** City-level best-season overrides where the country average misleads. */
const SEASON_BY_AIRPORT: Readonly<Record<string, string>> = {
  TFS: 'Egész évben, télen is 20 fok felett',
  LCA: 'Egész évben, november–március is enyhe',
  HKT: 'November–április',
  HAN: 'Október–április',
  SGN: 'December–április',
};

const GENERIC: DestinationEssentials = {
  bestSeason: 'Tavasz és ősz, a főszezonon kívül olcsóbb',
  money: 'Kártyával a helyi pénznemben fizess, és utasítsd el a forintos átváltást.',
  entry: 'Indulás előtt nézd meg a beutazási szabályokat a Konzuli Szolgálat oldalán.',
};

export const ESSENTIALS_DISCLAIMER =
  'Tájékoztató jellegű, magyar állampolgárokra vonatkozik. Indulás előtt ellenőrizd a Konzuli Szolgálat oldalán.';

export function getDestinationEssentials(country: string, airportCode?: string): DestinationEssentials {
  const base = BY_COUNTRY[country] ?? GENERIC;
  const season = airportCode ? SEASON_BY_AIRPORT[airportCode.toUpperCase()] : undefined;
  return season ? { ...base, bestSeason: season } : base;
}

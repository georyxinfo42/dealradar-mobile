import { formatHuf } from '../format';
import type { Itinerary, ItineraryDay, ItineraryRequest } from '../../types/itinerary';

export type ItineraryInput = Omit<ItineraryRequest, 'sessionId'>;

export function dailyBudgetHuf(input: ItineraryInput): number | undefined {
  if (!input.dailySpendTotalHuf) return undefined;
  return Math.round(input.dailySpendTotalHuf / Math.max(1, input.durationNights));
}

const MIDDLE_DAY_THEMES: Omit<ItineraryDay, 'day'>[] = [
  {
    title: 'Óváros és a fő látnivalók gyalog',
    slots: [
      { time: '08:30', activity: 'Reggeli egy helyi pékségben vagy kávézóban a szállás közelében.', tip: 'A pultnál fogyasztva sok helyen olcsóbb, mint asztalnál.' },
      { time: '09:30', activity: 'Ingyenes (borravalós) városnéző séta az óvárosban.', tip: 'Online előre foglalj helyet, a végén 5–10 € borravaló a szokás.' },
      { time: '12:30', activity: 'Ebéd napi menüvel egy helyiek által látogatott étteremben.', tip: 'Az ebédmenü gyakran fele annyiba kerül, mint ugyanaz este.' },
      { time: '14:00', activity: 'A város legfontosabb látnivalója (katedrális, vár vagy fő múzeum).', tip: 'Nézd meg, van-e ingyenes belépős nap vagy kombinált jegy.' },
      { time: '17:30', activity: 'Naplemente egy ingyenes kilátópontról.' },
      { time: '19:30', activity: 'Vacsora a turistanegyeden kívül, 2–3 utcával arrébb.' },
    ],
  },
  {
    title: 'Piacok és helyi negyedek',
    slots: [
      { time: '09:00', activity: 'Reggeli és nézelődés a központi vásárcsarnokban vagy piacon.', tip: 'Délelőtt a legnagyobb a választék, zárás előtt olcsóbb a friss áru.' },
      { time: '11:00', activity: 'Séta egy kevésbé turistás, hangulatos lakónegyedben.' },
      { time: '13:00', activity: 'Ebéd street foodból vagy piaci büféből.' },
      { time: '15:00', activity: 'Park, tengerpart vagy folyópart – pihenő délután.' },
      { time: '19:00', activity: 'Vacsora egy családi vendéglőben, helyi specialitással.' },
    ],
  },
  {
    title: 'Félnapos kirándulás a környéken',
    slots: [
      { time: '08:00', activity: 'Indulás helyi busszal vagy vonattal egy közeli kisvárosba, strandra vagy természeti látnivalóhoz.', tip: 'A menetjegy oda-vissza általában töredéke egy szervezett túra árának.' },
      { time: '12:30', activity: 'Piknik-ebéd szupermarketből vagy egyszerű helyi étkezde.' },
      { time: '14:00', activity: 'Túra, fürdés vagy felfedezés a célponton.' },
      { time: '17:30', activity: 'Visszaút a városba.' },
      { time: '20:00', activity: 'Könnyű vacsora, esti séta.' },
    ],
  },
  {
    title: 'Múzeumok és lassú nap',
    slots: [
      { time: '09:30', activity: 'Kései reggeli, utána egy kisebb, kevésbé zsúfolt múzeum vagy galéria.' },
      { time: '12:30', activity: 'Ebéd napi menüvel.' },
      { time: '14:00', activity: 'Szabadidő: kávézó, könyvesbolt, ajándékvásárlás a helyi boltokban.', tip: 'Szuvenírt piacon vagy szupermarketben vegyél, ne a fő turistautcán.' },
      { time: '18:00', activity: 'Aperitif vagy helyi ital egy kilátós teraszon.' },
      { time: '20:00', activity: 'Vacsora egy korábban kinézett, jól értékelt helyen.' },
    ],
  },
];

/** Practical, deterministic itinerary used when Claude is unavailable. */
export function buildTemplateItinerary(input: ItineraryInput): Itinerary {
  const city = input.destinationCity;
  const totalDays = input.durationNights + 1;
  const daily = dailyBudgetHuf(input);
  const airport = input.airportCode ? ` (${input.airportCode})` : '';

  const days: ItineraryDay[] = [
    {
      day: 1,
      title: `Érkezés és első esti séta – ${city}`,
      slots: [
        { time: 'Érkezés', activity: `Leszállás után tömegközlekedéssel a belvárosba${airport}.`, tip: 'Az érkezési csarnokban keresd a reptéri buszt vagy vonatot; a jegyautomata szinte mindig olcsóbb, mint a taxi.' },
        { time: '+1,5 óra', activity: 'Bejelentkezés a szállásra, vagy csomagmegőrzés, ha még korán van.' },
        { time: '17:00', activity: 'Könnyű tájékozódó séta a szállás környékén: bolt, megálló, pénzfelvevő.' },
        { time: '19:30', activity: 'Első vacsora egy helyiek által látogatott, egyszerű étteremben.', tip: 'A térképes értékeléseknél a helyi nyelvű véleményeket nézd.' },
      ],
    },
  ];

  for (let i = 0; i < totalDays - 2; i++) {
    const theme = MIDDLE_DAY_THEMES[i % MIDDLE_DAY_THEMES.length];
    days.push({ day: days.length + 1, ...theme });
  }

  days.push({
    day: days.length + 1,
    title: 'Utolsó reggel és hazautazás',
    slots: [
      { time: '08:30', activity: 'Reggeli, összepakolás, kijelentkezés.', tip: 'A csomagot sok szállás ingyen megőrzi a kijelentkezés után.' },
      { time: '10:00', activity: 'Utolsó séta vagy piac, helyi édesség vásárlása hazavinni.' },
      { time: 'Indulás −3 óra', activity: 'Indulás a reptérre ugyanazzal a tömegközlekedéssel, amivel érkeztél.', tip: 'Fapados járatnál a kézipoggyász méretét a reptéren is ellenőrzik – mérd le előre.' },
    ],
  });

  return {
    destinationCity: city,
    durationNights: input.durationNights,
    summary: `${input.durationNights} éjszakás, költségtudatos program ${city} városában${
      daily ? `, napi kb. ${formatHuf(daily)} költőpénzzel számolva` : ''
    }. A napok rugalmasak: az időpontok irányadók, a sorrend az időjáráshoz igazítható.`,
    airportTransfer: `A reptérről${airport} szinte mindig van közvetlen busz vagy vonat a belvárosba, jellemzően 2–6 € körüli jeggyel és 20–50 perces menetidővel. Taxit csak éjszakai érkezésnél vagy 3–4 fős társaságnál érdemes választani, akkor is előre egyeztetett fix áron vagy appon keresztül.${
      input.transferNote ? ` Itthon: ${input.transferNote}` : ''
    }`,
    days,
    foodTips: [
      'Ebédelj napi menüből: sok helyen ugyanaz a konyha délben fele áron elérhető.',
      'A fő tértől 2–3 utcányira már helyi árakat találsz.',
      'Piacon és pékségben reggelizz, a szállodai reggeli ritkán éri meg az árát.',
      'Csapvizet kérj, ha iható – az ásványvíz étteremben drága.',
    ],
    savingTips: [
      'Vegyél napijegyet vagy többnapos bérletet, ha naponta 3-nál többször utazol.',
      'Kártyával fizess forint helyett helyi pénznemben, és utasítsd el a dinamikus átváltást.',
      'Nézd meg a múzeumok ingyenes belépős napjait és a diák/ifjúsági kedvezményeket.',
      'A szupermarketes piknik egy étteremi ebéd harmadába kerül.',
    ],
    source: 'template',
  };
}

/**
 * In-app legal texts (required for App Store and Google Play review).
 * TODO before submission: fill in the operator details below, have the texts
 * reviewed, and publish the privacy policy at a public URL for the store listings.
 */
export const LEGAL_OPERATOR = '[Üzemeltető neve]';
export const LEGAL_CONTACT_EMAIL = '[kapcsolat@domain.hu]';
export const LEGAL_UPDATED = '2026. december 13.';

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalDocument {
  title: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Adatvédelmi tájékoztató',
  sections: [
    {
      heading: 'Röviden',
      body: 'Az alkalmazás használatához nem kell regisztrálnod, és nem kérünk tőled nevet, e-mail-címet vagy helyadatot. Nem használunk hirdetési azonosítót, és nem követünk más alkalmazásokon vagy weboldalakon keresztül.',
    },
    {
      heading: 'A készülékeden tárolt adatok',
      body: 'A mentett ajánlatokat, a feloldott útiterveket, az alapértelmezett indulási repteret, az utoljára keresett keretet és a keresési eredmények ideiglenes (1 órás) másolatát kizárólag a saját készülékeden tároljuk. Ezeket az alkalmazás törlésével bármikor eltávolíthatod; a keresési gyorsítótárat a Beállításokban is törölheted.',
    },
    {
      heading: 'A szerverünknek küldött adatok',
      body: 'Kereséskor a keretet, az indulási repteret, a régiót és az utazás hosszát elküldjük a szerverünknek, hogy ajánlatokat számoljunk. Útiterv kérésekor az ajánlat adatait (úti cél, időtartam, becsült napi költés) küldjük el. Ezek nem tartalmaznak személyes adatot, és nem kapcsoljuk őket hozzád.',
    },
    {
      heading: 'Külső szolgáltatások',
      body: 'A foglalási gombok (repjegy, szállás, programok, eSIM, utasbiztosítás) külső oldalakat nyitnak meg a böngésződben, partnerkövető paraméterrel. Ez a paraméter csak azt jelzi a partnernek, hogy tőlünk érkeztél; személyes adatot nem küldünk vele. Ezeken az oldalakon az adott szolgáltató adatkezelési szabályai érvényesek. A vásárlásokat az Apple App Store vagy a Google Play kezeli; bankkártyaadatokhoz nem férünk hozzá.',
    },
    {
      heading: 'Jogaid és kapcsolat',
      body: `Az adatkezelő: ${LEGAL_OPERATOR}. Kérdés, hozzáférési vagy törlési kérelem esetén írj a ${LEGAL_CONTACT_EMAIL} címre. Panasszal a Nemzeti Adatvédelmi és Információszabadság Hatósághoz (NAIH) is fordulhatsz.`,
    },
    { heading: 'Hatály', body: `Utolsó módosítás: ${LEGAL_UPDATED}.` },
  ],
};

/** Short line shown next to booking links and in Settings. */
export const PARTNER_DISCLOSURE_SHORT = 'Partnerlinkek: foglaláskor jutalékot kaphatunk, neked nem kerül többe.';

export const PARTNER_DISCLOSURE: LegalDocument = {
  title: 'Partnerlinkek',
  sections: [
    {
      heading: 'Hogyan tartjuk fenn az alkalmazást?',
      body: 'A foglalási gombok egy része partnerlink (affiliate link). Ha ezeken keresztül foglalsz repjegyet, szállást, programot, eSIM-et vagy utasbiztosítást, a partner jutalékot fizethet nekünk.',
    },
    {
      heading: 'Mit jelent ez neked?',
      body: 'Neked nem kerül többe: az árat és a feltételeket mindig a partner határozza meg, és ugyanazt fizeted, mintha közvetlenül mennél az oldalára.',
    },
    {
      heading: 'Függetlenség',
      body: 'Az ajánlatok sorrendje a becsült teljes költségen és az ár/érték arányon alapul, nem azon, hogy melyik partner fizet jutalékot.',
    },
    {
      heading: 'Partnerek',
      body: 'Jelenleg többek között a Travelpayouts hálózat partnerei, valamint repjegy-, szállás-, program-, eSIM- és utasbiztosítás-kereső oldalak. A foglalást mindig a partner bonyolítja le, az ő feltételei szerint.',
    },
    { heading: 'Hatály', body: `Utolsó módosítás: ${LEGAL_UPDATED}.` },
  ],
};

export const TERMS_OF_USE: LegalDocument = {
  title: 'Felhasználási feltételek',
  sections: [
    {
      heading: 'A szolgáltatás',
      body: 'Az alkalmazás tájékoztató jellegű utazási ötleteket és költségbecsléseket mutat. Nem vagyunk utazási iroda, nem értékesítünk repjegyet vagy szállást, és nem vagyunk fél a külső oldalakon kötött foglalásokban. A foglalási gombok partnerlinkek lehetnek, amelyek után jutalékot kaphatunk (részletek: Beállítások → Partnerlinkek).',
    },
    {
      heading: 'Árak és becslések',
      body: 'A megjelenített árak becslések, amelyek a foglalás pillanatában eltérhetnek. A végleges árat, a feltételeket és az elérhetőséget mindig a foglalási oldalon ellenőrizd. Az árak eltéréséből eredő károkért nem vállalunk felelősséget.',
    },
    {
      heading: 'Útiterv vásárlása',
      body: 'Az útiterv feloldása egyszeri, alkalmazáson belüli vásárlás, amelyet az Apple App Store vagy a Google Play bonyolít le, az ő feltételeik szerint. A feloldott útiterv a készülékeden marad. Visszatérítést az adott áruház szabályai szerint kérhetsz.',
    },
    {
      heading: 'Útitervek tartalma',
      body: 'Az útitervek részben automatikusan (mesterséges intelligenciával) készülnek. Az időpontok, nyitvatartások és árak tájékoztató jellegűek; indulás előtt ellenőrizd őket, és mindig tartsd be a helyi szabályokat és utazási figyelmeztetéseket.',
    },
    {
      heading: 'Felelősség és módosítás',
      body: `A szolgáltatást a jelenlegi állapotában nyújtjuk. A feltételeket módosíthatjuk; a lényeges változásokról az alkalmazásban tájékoztatunk. Kapcsolat: ${LEGAL_CONTACT_EMAIL}.`,
    },
    { heading: 'Hatály', body: `Utolsó módosítás: ${LEGAL_UPDATED}.` },
  ],
};

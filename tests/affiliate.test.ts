import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import {
  buildAffiliateUrl,
  buildDealAffiliateLinks,
  defaultDepartureDate,
  isAffiliateConfigured,
  isSafeExternalUrl,
} from '../src/lib/affiliate/buildAffiliateUrl';
import { makeDeal } from './fixtures';

const DEPART = new Date(2027, 4, 7); // Fri 7 May 2027

describe('affiliate links without a configured marker', () => {
  test('the test environment has no marker configured', () => {
    assert.equal(isAffiliateConfigured, false);
  });

  test('flight link is a pre-filled Skyscanner search with no tracking', () => {
    const url = new URL(
      buildAffiliateUrl({ kind: 'flight', origin: 'BUD', airportCode: 'fco', durationNights: 3, departDate: DEPART }),
    );
    assert.equal(url.hostname, 'www.skyscanner.hu');
    assert.equal(url.pathname, '/transport/flights/bud/fco/270507/270510/');
    assert.equal(url.searchParams.get('currency'), 'HUF');
    assert.equal(url.searchParams.has('marker'), false);
    assert.equal(url.searchParams.has('utm_source'), false);
  });

  test('stay link checks out exactly durationNights after check-in', () => {
    const url = new URL(
      buildAffiliateUrl({
        kind: 'stay',
        destinationCity: 'Róma',
        destinationCountry: 'Olaszország',
        durationNights: 12,
        checkIn: DEPART,
      }),
    );
    assert.equal(url.hostname, 'www.booking.com');
    assert.equal(url.searchParams.get('ss'), 'Róma, Olaszország');
    assert.equal(url.searchParams.get('checkin'), '2027-05-07');
    assert.equal(url.searchParams.get('checkout'), '2027-05-19');
  });

  test('eSIM uses the country page, falling back to the home page', () => {
    assert.equal(buildAffiliateUrl({ kind: 'esim', destinationCountry: 'Japán' }), 'https://www.airalo.com/japan-esim');
    assert.equal(buildAffiliateUrl({ kind: 'esim', destinationCountry: 'Ismeretlen' }), 'https://www.airalo.com/');
  });

  test('every link of a deal is a safe https URL', () => {
    const links = buildDealAffiliateLinks(makeDeal({ id: 'x', durationNights: 5 }));
    assert.deepEqual(Object.keys(links).sort(), ['activity', 'esim', 'flight', 'insurance', 'stay']);
    for (const [kind, link] of Object.entries(links)) assert.ok(isSafeExternalUrl(link), `${kind}: ${link}`);
  });

  test('a safe upstream deep link is kept as the base URL', () => {
    const deal = makeDeal({ id: 'live', bookingUrl: 'https://partner.example.com/book?id=42' });
    assert.equal(buildDealAffiliateLinks(deal).flight, 'https://partner.example.com/book?id=42');
  });

  test('an unsafe upstream deep link is ignored', () => {
    const deal = makeDeal({ id: 'bad', bookingUrl: 'javascript:alert(1)' });
    assert.match(buildDealAffiliateLinks(deal).flight, /^https:\/\/www\.skyscanner\.hu\//);
  });
});

describe('affiliate links with a marker', () => {
  test('a marker adds partner and utm tracking', () => {
    const url = new URL(buildAffiliateUrl({ kind: 'stay', destinationCity: 'Bari', durationNights: 3 }, { marker: 'm123' }));
    assert.equal(url.searchParams.get('marker'), 'm123');
    assert.equal(url.searchParams.get('utm_source'), 'dealradar');
    assert.equal(url.searchParams.get('utm_medium'), 'affiliate');
    assert.equal(url.searchParams.get('utm_campaign'), 'stay');
  });

  test('a blank marker override counts as no marker', () => {
    const url = new URL(buildAffiliateUrl({ kind: 'esim', destinationCountry: 'Japán' }, { marker: '   ' }));
    assert.equal(url.searchParams.has('marker'), false);
  });

  test('deep links that already carry a marker are left untouched', () => {
    const link = 'https://partner.example.com/book?marker=theirs';
    const result = buildAffiliateUrl(
      { kind: 'flight', origin: 'BUD', airportCode: 'BCN', durationNights: 3, deepLink: link },
      { marker: 'mine' },
    );
    assert.equal(result, link);
  });
});

describe('affiliate links with configured env (marker, program id, template)', () => {
  const ENV = {
    EXPO_PUBLIC_AFFILIATE_MARKER: 'env-marker',
    EXPO_PUBLIC_TRAVELPAYOUTS_FLIGHT_PROGRAM_ID: '4114',
    EXPO_PUBLIC_AFFILIATE_STAY_URL: 'https://hotels.example.com/s?q={city}&in={checkin}&ref={marker}',
  };
  let configured: typeof import('../src/lib/affiliate/buildAffiliateUrl');

  before(async () => {
    Object.assign(process.env, ENV);
    // Config is read at module load, so load a fresh instance after setting env.
    // The query string makes Node load a separate module instance.
    const freshInstance: string = '../src/lib/affiliate/buildAffiliateUrl?configured';
    configured = (await import(freshInstance)) as typeof configured;
  });

  after(() => {
    for (const key of Object.keys(ENV)) delete process.env[key];
  });

  test('the configured marker is picked up', () => {
    assert.equal(configured.isAffiliateConfigured, true);
    assert.equal(configured.AFFILIATE_MARKER, 'env-marker');
  });

  test('a program id routes the link through the tp.media redirect', () => {
    const url = new URL(
      configured.buildAffiliateUrl({ kind: 'flight', origin: 'VIE', airportCode: 'BCN', durationNights: 4, departDate: DEPART }),
    );
    assert.equal(url.origin + url.pathname, 'https://tp.media/r');
    assert.equal(url.searchParams.get('marker'), 'env-marker');
    assert.equal(url.searchParams.get('p'), '4114');
    assert.match(url.searchParams.get('u') ?? '', /^https:\/\/www\.skyscanner\.hu\/transport\/flights\/vie\/bcn\//);
  });

  test('a template with {marker} is filled, URL-encoded and used as-is', () => {
    const result = configured.buildAffiliateUrl({
      kind: 'stay',
      destinationCity: 'Palma de Mallorca',
      durationNights: 3,
      checkIn: DEPART,
    });
    assert.equal(result, 'https://hotels.example.com/s?q=Palma%20de%20Mallorca&in=2027-05-07&ref=env-marker');
  });

  test('kinds without a program id or template still get utm tracking', () => {
    const url = new URL(configured.buildAffiliateUrl({ kind: 'esim', destinationCountry: 'Thaiföld' }));
    assert.equal(url.searchParams.get('marker'), 'env-marker');
    assert.equal(url.searchParams.get('utm_campaign'), 'esim');
  });
});

describe('Travelpayouts marker 821704 from EXPO_PUBLIC_TRAVELPAYOUTS_MARKER', () => {
  const MARKER = '821704';
  let tp: typeof import('../src/lib/affiliate/buildAffiliateUrl');

  before(async () => {
    delete process.env.EXPO_PUBLIC_AFFILIATE_MARKER;
    process.env.EXPO_PUBLIC_TRAVELPAYOUTS_MARKER = MARKER;
    const freshInstance: string = '../src/lib/affiliate/buildAffiliateUrl?travelpayouts';
    tp = (await import(freshInstance)) as typeof tp;
  });

  after(() => {
    delete process.env.EXPO_PUBLIC_TRAVELPAYOUTS_MARKER;
  });

  test('the legacy Travelpayouts variable is picked up as the marker', () => {
    assert.equal(tp.AFFILIATE_MARKER, MARKER);
    assert.equal(tp.isAffiliateConfigured, true);
  });

  test('flight, stay and activity links carry the marker and utm tracking', () => {
    const cases = [
      { kind: 'flight', origin: 'BUD', airportCode: 'FCO', durationNights: 3, departDate: DEPART },
      { kind: 'stay', destinationCity: 'Róma', destinationCountry: 'Olaszország', durationNights: 3, checkIn: DEPART },
      { kind: 'activity', destinationCity: 'Róma', destinationCountry: 'Olaszország' },
    ] as const;
    for (const target of cases) {
      const url = new URL(tp.buildAffiliateUrl(target));
      assert.equal(url.searchParams.getAll('marker').join(','), MARKER, target.kind);
      assert.equal(url.searchParams.get('utm_source'), 'dealradar');
      assert.equal(url.searchParams.get('utm_campaign'), target.kind);
    }
  });

  test('every button link of a deal (flight, stay, activity, eSIM, insurance) carries the marker', () => {
    const links = tp.buildDealAffiliateLinks(makeDeal({ id: 'tp', durationNights: 4 }));
    assert.deepEqual(Object.keys(links).sort(), ['activity', 'esim', 'flight', 'insurance', 'stay']);
    for (const [kind, link] of Object.entries(links)) {
      assert.ok(tp.isSafeExternalUrl(link), `${kind}: ${link}`);
      assert.equal(new URL(link).searchParams.get('marker'), MARKER, `${kind}: ${link}`);
    }
  });

  test('an explicit marker option still overrides the env marker', () => {
    const url = new URL(tp.buildAffiliateUrl({ kind: 'esim', destinationCountry: 'Japán' }, { marker: 'other' }));
    assert.equal(url.searchParams.get('marker'), 'other');
  });
});

describe('link safety and dates', () => {
  test('only absolute https URLs with a real host pass', () => {
    assert.ok(isSafeExternalUrl('https://www.booking.com/x'));
    for (const bad of ['http://booking.com', 'javascript:alert(1)', 'https://localhost', 'https://u:p@evil.com', '', null]) {
      assert.equal(isSafeExternalUrl(bad), false, String(bad));
    }
    assert.equal(isSafeExternalUrl(`https://a.com/${'x'.repeat(5000)}`), false);
  });

  test('default departure is the first Friday at least two weeks out', () => {
    const now = new Date(2026, 11, 13); // Sunday
    const depart = defaultDepartureDate(now);
    assert.equal(depart.getDay(), 5);
    const days = Math.round((depart.getTime() - now.getTime()) / 86_400_000);
    assert.ok(days >= 14 && days < 21, `got ${days} days`);
  });
});

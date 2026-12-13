import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';
import type { DealSearchInput } from '../src/types/deals';
import { buildDealAffiliateUrl, parseIsoDay } from '../src/lib/affiliate/buildAffiliateUrl';
import { refineDealsForSearch } from '../src/lib/providers/dealSelection';
import { buildDealsQueryUrl } from '../src/lib/services/dealsQuery';
import { formatTripDates, formatUpdatedAt } from '../src/lib/format';
import { travelDealSchema } from '../src/lib/validation/schemas';
import { TtlCache } from '../server/cache/ttlCache';
import {
  buildAviasalesUrl,
  clearFareCache,
  parseCheapPrices,
  parsePricesForDates,
  readTravelpayoutsConfig,
  type FlightFare,
} from '../server/providers/travelpayouts';
import { buildLiveDeals, LiveDealProvider } from '../server/providers/liveDealProvider';
import { handleDealsSearch, parseDealsQuery } from '../server/routes/deals';

/** Fixed "now": 2026-12-13 12:00 UTC. */
const NOW = Date.parse('2026-12-13T12:00:00Z');

const pricesForDatesBody = {
  success: true,
  currency: 'huf',
  data: [
    {
      origin: 'BUD',
      destination: 'BCN',
      origin_airport: 'BUD',
      destination_airport: 'BCN',
      price: 41_500,
      airline: 'W6',
      flight_number: '2377',
      departure_at: '2027-01-15T06:10:00+01:00',
      return_at: '2027-01-18T21:40:00+01:00',
      transfers: 0,
      return_transfers: 0,
      link: '/search/BUD1501BCN18011?t=W6abc&search_date=13122026',
    },
    // City code that maps to a dataset airport (ROM -> FCO).
    {
      origin: 'BUD',
      destination: 'ROM',
      destination_airport: 'CIA',
      price: 30_100,
      airline: 'FR',
      departure_at: '2027-01-08T07:00:00+01:00',
      return_at: '2027-01-11T09:00:00+01:00',
      transfers: 0,
    },
    // Departs tomorrow: too soon.
    { origin: 'BUD', destination: 'NAP', price: 9_000, departure_at: '2026-12-14T07:00:00+01:00', return_at: '2026-12-17T07:00:00+01:00' },
    // Unknown destination.
    { origin: 'BUD', destination: 'XYZ', price: 9_000, departure_at: '2027-01-14T07:00:00+01:00', return_at: '2027-01-17T07:00:00+01:00' },
    // Malformed.
    { origin: 'BUD', destination: 'ATH', price: 'cheap' },
  ],
};

const cheapBody = {
  success: true,
  data: {
    BCN: {
      '0': { price: 39_000, airline: 'FR', departure_at: '2027-02-05T10:00:00Z', return_at: '2027-02-08T10:00:00Z', expires_at: '2027-01-01T00:00:00Z' },
      // Expired.
      '1': { price: 1_000, airline: 'FR', departure_at: '2027-02-05T10:00:00Z', return_at: '2027-02-08T10:00:00Z', expires_at: '2026-12-01T00:00:00Z' },
    },
    DXB: {
      '0': { price: 120_000, airline: 'FZ', departure_at: '2027-03-01T10:00:00Z', return_at: '2027-03-08T10:00:00Z' },
    },
  },
  error: null,
};

const baseInput: DealSearchInput = { origin: 'BUD', region: 'anywhere', duration: 'weekend', budgetHuf: 3_000_000 };

describe('Travelpayouts response parsing', () => {
  test('prices_for_dates: exact dates, nights, city-code aliases; skips soon, unknown and malformed', () => {
    const fares = parsePricesForDates(pricesForDatesBody, 'BUD', NOW);
    assert.deepEqual(
      fares.map((f) => [f.destination, f.departDate, f.returnDate, f.nights, f.priceHuf]),
      [
        ['BCN', '2027-01-15', '2027-01-18', 3, 41_500],
        ['FCO', '2027-01-08', '2027-01-11', 3, 30_100],
      ],
    );
    assert.equal(fares[0].searchDestination, 'BCN');
    assert.equal(fares[1].searchDestination, 'ROM');
    assert.equal(fares[0].transfers, 0);
  });

  test('prices/cheap: nested by destination, expired prices skipped', () => {
    const fares = parseCheapPrices(cheapBody, 'BUD', NOW);
    assert.deepEqual(
      fares.map((f) => [f.destination, f.priceHuf, f.nights]),
      [
        ['BCN', 39_000, 3],
        ['DXB', 120_000, 7],
      ],
    );
  });

  test('error bodies yield no fares', () => {
    assert.deepEqual(parsePricesForDates({ success: false, data: null, error: 'Unauthorized' }, 'BUD', NOW), []);
    assert.deepEqual(parseCheapPrices('nope', 'BUD', NOW), []);
  });
});

describe('Aviasales affiliate link', () => {
  const fare: FlightFare = {
    origin: 'BUD',
    destination: 'BCN',
    searchDestination: 'BCN',
    priceHuf: 41_500,
    departDate: '2027-01-15',
    returnDate: '2027-01-18',
    nights: 3,
    link: '/search/BUD1501BCN18011?t=W6abc',
  };

  test('solo: the API ticket link with marker 821704 and HUF', () => {
    const url = new URL(buildAviasalesUrl(fare, 1, '821704'));
    assert.equal(url.origin, 'https://www.aviasales.com');
    assert.equal(url.pathname, '/search/BUD1501BCN18011');
    assert.equal(url.searchParams.get('t'), 'W6abc');
    assert.equal(url.searchParams.get('marker'), '821704');
    assert.equal(url.searchParams.get('currency'), 'huf');
  });

  test('group: same exact dates with the passenger count in the path', () => {
    const url = new URL(buildAviasalesUrl(fare, 3, '821704'));
    assert.equal(url.pathname, '/search/BUD1501BCN18013');
    assert.equal(url.searchParams.get('t'), null);
    assert.equal(url.searchParams.get('marker'), '821704');
  });

  test('an absolute or foreign link from upstream is never followed', () => {
    const url = new URL(buildAviasalesUrl({ ...fare, link: '//evil.example/search/x' }, 1, '821704'));
    assert.equal(url.origin, 'https://www.aviasales.com');
    assert.equal(url.pathname, '/search/BUD1501BCN18011');
  });
});

describe('live deals', () => {
  const fares = [...parsePricesForDates(pricesForDatesBody, 'BUD', NOW), ...parseCheapPrices(cheapBody, 'BUD', NOW)];
  const snapshot = { fares, fetchedAt: new Date(NOW).toISOString() };

  test('cheapest fitting fare per destination, with exact dates and a tracked link', () => {
    const deals = buildLiveDeals(snapshot, baseInput, '821704');
    const bcn = deals.find((d) => d.airportCode === 'BCN');
    assert.ok(bcn);
    assert.equal(bcn.flightPriceHuf, 39_000, 'cheapest BCN fare that is not expired');
    assert.equal(bcn.departDate, '2027-02-05');
    assert.equal(bcn.returnDate, '2027-02-08');
    assert.match(bcn.bookingUrl, /^https:\/\/www\.aviasales\.com\/search\/BUD0502BCN08021\?/);
    assert.ok(travelDealSchema.safeParse(bcn).success, 'live deals pass the app schema');
    // 7-night Dubai fare does not fit a weekend.
    assert.equal(deals.some((d) => d.airportCode === 'DXB'), false);
  });

  test('group pricing: per-person totals with shared rooms; link for the whole group', () => {
    const [solo] = buildLiveDeals(snapshot, { ...baseInput, region: 'europe', countries: ['Spanyolország'] }, '821704');
    const [group] = buildLiveDeals(snapshot, { ...baseInput, countries: ['Spanyolország'], travelers: 4 }, '821704');
    assert.equal(group.travelers, 4);
    assert.equal(group.flightPriceHuf, solo.flightPriceHuf, 'flight stays per person');
    assert.ok(group.stayTotalHuf < solo.stayTotalHuf, 'two share a room');
    assert.match(group.bookingUrl, /BUD0502BCN08024\?/);
    // The client re-applies group pricing on every read: must be a no-op.
    assert.deepEqual(refineDealsForSearch([group], { ...baseInput, travelers: 4 }), [group]);
  });

  test('the client flight link keeps the server deep link; stay and insurance use its dates', () => {
    const [deal] = buildLiveDeals(snapshot, { ...baseInput, countries: ['Spanyolország'] }, '821704');
    assert.equal(buildDealAffiliateUrl(deal, 'flight', { marker: '821704' }), deal.bookingUrl);
    const stay = new URL(buildDealAffiliateUrl(deal, 'stay', { marker: '821704' }));
    assert.equal(stay.searchParams.get('checkin'), '2027-02-05');
    assert.equal(stay.searchParams.get('checkout'), '2027-02-08');
  });
});

describe('LiveDealProvider fallback', () => {
  afterEach(() => clearFareCache());

  const okFetch = async (input: string | URL) => {
    const path = new URL(String(input)).pathname;
    const body = path.includes('prices_for_dates') ? pricesForDatesBody : cheapBody;
    return new Response(JSON.stringify(body), { status: 200 });
  };

  test('no token: curated deals, flagged as fallback, upstream never called', async () => {
    let calls = 0;
    const provider = new LiveDealProvider({
      env: {},
      fetchImpl: async () => {
        calls++;
        throw new Error('must not be called');
      },
    });
    const result = await provider.search(baseInput);
    assert.equal(result.isFallback, true);
    assert.ok(result.deals.length > 0);
    assert.equal(calls, 0);
  });

  test('upstream down: curated deals instead of an error', async () => {
    const provider = new LiveDealProvider({
      env: { TRAVELPAYOUTS_API_TOKEN: 'test' },
      fetchImpl: async () => new Response('oops', { status: 503 }),
    });
    const result = await provider.search(baseInput);
    assert.equal(result.isFallback, true);
    assert.ok(result.deals.length > 0);
  });

  test('BTS has no live data: curated deals', async () => {
    const provider = new LiveDealProvider({ env: { TRAVELPAYOUTS_API_TOKEN: 'test' }, fetchImpl: okFetch });
    assert.equal((await provider.search({ ...baseInput, origin: 'BTS' })).isFallback, true);
  });

  test('configured: live deals with updatedAt; fares cached so a second search makes no requests', async () => {
    let calls = 0;
    const provider = new LiveDealProvider({
      env: { TRAVELPAYOUTS_API_TOKEN: 'test' },
      fetchImpl: async (input) => {
        calls++;
        const url = new URL(String(input));
        assert.equal(url.searchParams.get('currency'), 'huf');
        return okFetch(input);
      },
    });
    const first = await provider.search(baseInput);
    assert.equal(first.isFallback, false);
    assert.ok(first.updatedAt);
    assert.ok(first.deals.every((d) => d.bookingUrl.includes('marker=821704')));
    const callsAfterFirst = calls;
    assert.ok(callsAfterFirst > 0);
    await provider.search({ ...baseInput, travelers: 2 });
    assert.equal(calls, callsAfterFirst);
  });
});

describe('GET /api/deals', () => {
  test('query params become a validated search', () => {
    const parsed = parseDealsQuery(new URLSearchParams('origin=vie&currency=HUF&travelers=2&budget=150000&nights=5'));
    assert.ok('input' in parsed);
    assert.deepEqual(parsed.input, {
      origin: 'VIE',
      region: 'anywhere',
      duration: 'custom',
      customNights: 5,
      budgetHuf: 150_000,
      travelers: 2,
    });
  });

  test('only HUF; invalid values are a 400', async () => {
    assert.ok('error' in parseDealsQuery(new URLSearchParams('currency=EUR')));
    assert.ok('error' in parseDealsQuery(new URLSearchParams('travelers=12')));
    const res = await handleDealsSearch(parseDealsQuery(new URLSearchParams('origin=XXX')), {
      search: async () => assert.fail('must not search'),
    });
    assert.equal(res.status, 400);
  });

  test('the app request round-trips through the server parser', () => {
    const input: DealSearchInput = {
      origin: 'BUD',
      region: 'europe',
      duration: 'custom',
      customNights: 4,
      budgetHuf: 200_000,
      travelers: 3,
      countries: ['Olaszország', 'Spanyolország'],
    };
    const url = new URL(buildDealsQueryUrl('https://api.example.com/api/deals', input));
    assert.equal(url.searchParams.get('currency'), 'HUF');
    const parsed = parseDealsQuery(url.searchParams);
    assert.ok('input' in parsed);
    assert.deepEqual(parsed.input, input);
  });
});

describe('helpers', () => {
  test('token is read from the environment only; marker defaults to 821704', () => {
    assert.equal(readTravelpayoutsConfig({}), null);
    assert.deepEqual(readTravelpayoutsConfig({ TRAVELPAYOUTS_API_TOKEN: ' abc ' }), {
      token: 'abc',
      marker: '821704',
      market: 'hu',
    });
  });

  test('TtlCache expires entries and coalesces concurrent loads', async () => {
    let now = 0;
    const cache = new TtlCache<number>(1_000, { now: () => now });
    let loads = 0;
    const load = async () => ++loads;
    const [a, b] = await Promise.all([cache.getOrLoad('k', load), cache.getOrLoad('k', load)]);
    assert.deepEqual([a, b, loads], [1, 1, 1]);
    now = 999;
    assert.equal(await cache.getOrLoad('k', load), 1);
    now = 1_000;
    assert.equal(await cache.getOrLoad('k', load), 2);
  });

  test('date helpers', () => {
    assert.equal(parseIsoDay('2027-02-30'), undefined);
    assert.equal(parseIsoDay('2027-02-05')?.getDate(), 5);
    assert.equal(formatTripDates('2027-05-15', '2027-05-18'), 'máj. 15. – máj. 18.');
    assert.equal(formatTripDates(undefined, '2027-05-18'), null);
    const at = new Date(2027, 4, 15, 9, 5);
    assert.equal(formatUpdatedAt(at.toISOString(), new Date(2027, 4, 15, 18)), '09:05');
    assert.equal(formatUpdatedAt(at.toISOString(), new Date(2027, 4, 16)), '05. 15. 09:05');
    assert.equal(formatUpdatedAt('bad'), null);
  });
});

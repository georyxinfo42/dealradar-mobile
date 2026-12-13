import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TRAVELERS_MAX, TRAVELERS_MIN, type DealSearchInput } from '../src/types/deals';
import {
  DEFAULT_TRAVELERS,
  applyTravelerPricing,
  clampTravelers,
  formatTravelers,
  groupTotalHuf,
  resolveTravelers,
  roomsFor,
  sharedStayPerPersonHuf,
} from '../src/lib/travelers';
import { generateMockCandidates, mockDealProvider } from '../src/lib/providers/mockDealProvider';
import { refineDealsForSearch } from '../src/lib/providers/dealSelection';
import { dealSearchSchema } from '../src/lib/validation/dealSearch';
import { buildAffiliateUrl, buildDealAffiliateLinks } from '../src/lib/affiliate/buildAffiliateUrl';
import { makeDeal } from './fixtures';

const DEPART = new Date(2027, 4, 7);

const search = (extra: Partial<DealSearchInput> = {}): DealSearchInput => ({
  budgetHuf: 250_000,
  origin: 'BUD',
  region: 'europe',
  duration: 'short_trip',
  ...extra,
});

describe('traveler count', () => {
  test('is clamped to 1–9 and rounded; junk falls back to one person', () => {
    assert.equal(TRAVELERS_MIN, 1);
    assert.equal(TRAVELERS_MAX, 9);
    assert.equal(clampTravelers(0), 1);
    assert.equal(clampTravelers(-3), 1);
    assert.equal(clampTravelers(12), 9);
    assert.equal(clampTravelers(2.4), 2);
    assert.equal(clampTravelers(Number.NaN), 1);
  });

  test('missing counts (older searches and saved deals) mean one person', () => {
    assert.equal(resolveTravelers(undefined), 1);
    assert.equal(resolveTravelers({}), 1);
    assert.equal(resolveTravelers({ travelers: 4 }), 4);
    assert.equal(DEFAULT_TRAVELERS, 2);
    assert.equal(formatTravelers(3), '3 fő');
  });

  test('two people share a room', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(roomsFor), [1, 1, 2, 2, 3, 5]);
  });

  test('stay per person is the room cost split across the group, rounded to 1000 Ft', () => {
    assert.equal(sharedStayPerPersonHuf(60_000, 1), 60_000);
    assert.equal(sharedStayPerPersonHuf(60_000, 2), 30_000);
    assert.equal(sharedStayPerPersonHuf(60_000, 3), 40_000); // 2 rooms / 3 people
    assert.equal(sharedStayPerPersonHuf(60_000, 4), 30_000);
  });
});

describe('group pricing of a deal', () => {
  const solo = makeDeal({ id: 'x', flightPriceHuf: 40_000, stayTotalHuf: 60_000, dailySpendTotalHuf: 30_000 });

  test('only the stay changes; the total still adds up per person', () => {
    const duo = applyTravelerPricing(solo, 2);
    assert.equal(duo.flightPriceHuf, 40_000);
    assert.equal(duo.dailySpendTotalHuf, 30_000);
    assert.equal(duo.stayTotalHuf, 30_000);
    assert.equal(duo.totalEstimatedHuf, 100_000);
    assert.equal(duo.travelers, 2);
    assert.equal(duo.id, solo.id, 'ids must not depend on group size, so saves and unlocks carry over');
  });

  test('the trip total is the per-person price times the group', () => {
    assert.equal(groupTotalHuf(solo), 130_000);
    assert.equal(groupTotalHuf(applyTravelerPricing(solo, 4)), 4 * 100_000);
  });

  test('one person is a no-op and pricing twice does not discount twice', () => {
    assert.equal(applyTravelerPricing(solo, 1), solo);
    const duo = applyTravelerPricing(solo, 2);
    assert.equal(applyTravelerPricing(duo, 2), duo);
    assert.equal(applyTravelerPricing(duo, 4), duo);
    assert.equal(solo.travelers, undefined, 'input deals must not be mutated');
  });
});

describe('group searches', () => {
  test('same deals as a solo search, never more expensive per person', () => {
    const solo = new Map(generateMockCandidates(search()).map((d) => [d.id, d]));
    const group = generateMockCandidates(search({ travelers: 2 }));
    assert.equal(group.length, solo.size);
    for (const deal of group) {
      const single = solo.get(deal.id);
      assert.ok(single, deal.id);
      assert.equal(deal.travelers, 2);
      assert.equal(deal.flightPriceHuf, single.flightPriceHuf);
      assert.ok(deal.totalEstimatedHuf <= single.totalEstimatedHuf, deal.id);
      assert.equal(deal.totalEstimatedHuf, deal.flightPriceHuf + deal.stayTotalHuf + deal.dailySpendTotalHuf);
    }
  });

  test('the per-person budget is checked against the shared price', async () => {
    const budgetHuf = 120_000;
    const deals = await mockDealProvider.searchDeals(search({ budgetHuf, travelers: 4, region: 'anywhere' }));
    assert.ok(deals.length > 0);
    for (const deal of deals) assert.equal(!!deal.overBudget, deal.totalEstimatedHuf > budgetHuf, deal.id);
  });

  test('live responses get group pricing and a re-checked budget flag', () => {
    const solo = makeDeal({ id: 'live', stayTotalHuf: 80_000, overBudget: true }); // 150k solo
    const [duo] = refineDealsForSearch([solo], search({ budgetHuf: 120_000, travelers: 2 })); // 110k each
    assert.equal(duo.totalEstimatedHuf, 110_000);
    assert.equal(!!duo.overBudget, false);
    assert.deepEqual(refineDealsForSearch([duo], search({ budgetHuf: 120_000, travelers: 2 })), [duo], 'idempotent');
  });
});

describe('search validation', () => {
  const base = { budgetHuf: 200_000, origin: 'BUD', region: 'anywhere', duration: 'weekend' };

  test('travelers are kept and bounded to 1–9', () => {
    const ok = dealSearchSchema.safeParse({ ...base, travelers: 4 });
    assert.ok(ok.success);
    assert.equal(ok.data.travelers, 4);
    for (const bad of [0, 10, 2.5]) {
      const result = dealSearchSchema.safeParse({ ...base, travelers: bad });
      assert.equal(result.success, false, String(bad));
      assert.equal(result.error?.issues[0].path[0], 'travelers');
    }
  });

  test('searches without travelers stay valid and unchanged', () => {
    const result = dealSearchSchema.safeParse(base);
    assert.ok(result.success);
    assert.deepEqual(result.data, base);
  });
});

describe('affiliate links for a group', () => {
  test('the flight search asks for every passenger', () => {
    const url = new URL(
      buildAffiliateUrl({ kind: 'flight', origin: 'BUD', airportCode: 'FCO', durationNights: 3, travelers: 3, departDate: DEPART }),
    );
    assert.equal(url.searchParams.get('adultsv2'), '3');
  });

  test('the stay search books two guests per room', () => {
    const url = new URL(
      buildAffiliateUrl({ kind: 'stay', destinationCity: 'Róma', durationNights: 3, travelers: 3, checkIn: DEPART }),
    );
    assert.equal(url.searchParams.get('group_adults'), '3');
    assert.equal(url.searchParams.get('no_rooms'), '2');
  });

  test('deal links carry the group, solo deals stay at one adult', () => {
    const group = buildDealAffiliateLinks(makeDeal({ id: 'g', travelers: 4 }));
    assert.equal(new URL(group.flight).searchParams.get('adultsv2'), '4');
    assert.equal(new URL(group.stay).searchParams.get('no_rooms'), '2');

    const solo = buildDealAffiliateLinks(makeDeal({ id: 's' }));
    assert.equal(new URL(solo.flight).searchParams.get('adultsv2'), '1');
    assert.equal(new URL(solo.stay).searchParams.get('group_adults'), '1');
  });

  test('the Travelpayouts marker still wraps group links', () => {
    const url = new URL(buildAffiliateUrl({ kind: 'stay', destinationCity: 'Bari', durationNights: 3, travelers: 2 }, { marker: '821704' }));
    assert.equal(url.searchParams.get('marker'), '821704');
    assert.equal(url.searchParams.get('group_adults'), '2');
  });
});

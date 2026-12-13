import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEFAULT_SORT, SORT_LABELS, flightSavingsHuf, recommendationScore, sortDeals } from '../src/lib/sortDeals';
import { generateMockCandidates } from '../src/lib/providers/mockDealProvider';
import { ids, makeDeal } from './fixtures';

describe('sortDeals', () => {
  const cheap = makeDeal({ id: 'cheap', flightPriceHuf: 10_000, typicalFlightPriceHuf: 12_000 }); // saves 2k
  const mid = makeDeal({ id: 'mid', flightPriceHuf: 30_000, typicalFlightPriceHuf: 50_000 }); // saves 20k
  const pricey = makeDeal({ id: 'pricey', flightPriceHuf: 60_000 }); // typical fare unknown
  const over = makeDeal({ id: 'over', flightPriceHuf: 1_000, overBudget: true });
  const overBig = makeDeal({ id: 'over-big', flightPriceHuf: 90_000, overBudget: true });
  const deals = [overBig, pricey, over, mid, cheap];

  test('exposes recommended, cheapest and savings, defaulting to recommended', () => {
    assert.equal(DEFAULT_SORT, 'recommended');
    for (const key of ['recommended', 'cheapest', 'savings'] as const) assert.ok(SORT_LABELS[key]);
  });

  test('cheapest orders by total trip cost', () => {
    assert.deepEqual(ids(sortDeals(deals, 'cheapest')), ['cheap', 'mid', 'pricey', 'over', 'over-big']);
  });

  test('savings puts the biggest saving first and unknown typical fares last', () => {
    assert.deepEqual(ids(sortDeals(deals, 'savings')), ['mid', 'cheap', 'pricey', 'over', 'over-big']);
    assert.equal(flightSavingsHuf(mid), 20_000);
    assert.equal(flightSavingsHuf(pricey), null);
  });

  test('over-budget alternatives always stay last, smallest overage first', () => {
    for (const sort of ['recommended', 'cheapest', 'savings', 'direct', 'flight'] as const) {
      assert.deepEqual(ids(sortDeals(deals, sort)).slice(-2), ['over', 'over-big'], sort);
    }
  });

  test('does not mutate its input', () => {
    const before = ids(deals);
    sortDeals(deals, 'cheapest');
    assert.deepEqual(ids(deals), before);
  });

  test('recommended favours value per night', () => {
    const weekend = makeDeal({ id: 'weekend', durationNights: 2, stopsCount: 0 }); // 65k/night
    const week = makeDeal({ id: 'week', durationNights: 7, flightPriceHuf: 80_000, stopsCount: 0 }); // 24k/night
    assert.deepEqual(ids(sortDeals([weekend, week], 'recommended')), ['week', 'weekend']);
  });

  test('recommended adapts to travel style', () => {
    // Slightly cheaper with a connection vs. a little dearer but direct, full-service.
    const oneStop = makeDeal({ id: 'one-stop', flightPriceHuf: 35_000, stopsCount: 1, fareTier: 'budget' });
    const direct = makeDeal({ id: 'direct', flightPriceHuf: 45_000, stopsCount: 0, fareTier: 'comfort' });
    const pair = [direct, oneStop];

    assert.deepEqual(ids(sortDeals(pair, 'recommended', { travelStyle: 'budget' })), ['one-stop', 'direct']);
    assert.deepEqual(ids(sortDeals(pair, 'recommended', { travelStyle: 'comfort' })), ['direct', 'one-stop']);
    assert.ok(recommendationScore(oneStop, 'budget') < recommendationScore(oneStop, 'comfort'));
  });

  test('direct puts non-stop flights first and unknown stops last', () => {
    const result = sortDeals(
      [
        makeDeal({ id: 'unknown' }),
        makeDeal({ id: 'two', stopsCount: 2 }),
        makeDeal({ id: 'zero', stopsCount: 0 }),
      ],
      'direct',
    );
    assert.deepEqual(ids(result), ['zero', 'two', 'unknown']);
  });

  test('mock deals carry a typical fare so savings sorting is meaningful', () => {
    const candidates = generateMockCandidates({ budgetHuf: 500_000, origin: 'BUD', region: 'europe', duration: 'weekend' });
    assert.ok(candidates.every((d) => typeof d.typicalFlightPriceHuf === 'number'));
    const top = sortDeals(candidates, 'savings')[0];
    assert.ok((flightSavingsHuf(top) ?? 0) > 0, 'best saving should be positive on a multi-carrier route');
  });
});

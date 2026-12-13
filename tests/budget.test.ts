import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CUSTOM_NIGHTS_MAX, CUSTOM_NIGHTS_MIN, type DealSearchInput } from '../src/types/deals';
import { clampNights, resolveTripNights } from '../src/lib/providers/dealSelection';
import { estimateLocalCosts, getCityCostEstimate, stayDiscountFactor } from '../src/lib/data/cityCostEstimates';
import { generateMockCandidates, mockDealProvider } from '../src/lib/providers/mockDealProvider';
import { buildOnboardingSearch, durationForBudget } from '../src/lib/onboarding';

const custom = (customNights: number, extra: Partial<DealSearchInput> = {}): DealSearchInput => ({
  budgetHuf: 3_000_000,
  origin: 'BUD',
  region: 'europe',
  duration: 'custom',
  customNights,
  ...extra,
});

describe('trip nights', () => {
  test('presets resolve to their target and window', () => {
    assert.deepEqual(resolveTripNights({ duration: 'weekend' }), { target: 3, min: 2, max: 3 });
    assert.equal(resolveTripNights({ duration: 'short_trip' }).target, 4);
    assert.equal(resolveTripNights({ duration: 'one_week' }).target, 7);
    assert.equal(resolveTripNights({ duration: 'two_weeks' }).target, 14);
  });

  test('custom nights are exact and clamped to 1–30', () => {
    assert.equal(CUSTOM_NIGHTS_MIN, 1);
    assert.equal(CUSTOM_NIGHTS_MAX, 30);
    assert.deepEqual(resolveTripNights({ duration: 'custom', customNights: 9 }), { target: 9, min: 9, max: 9 });
    assert.equal(clampNights(0), 1);
    assert.equal(clampNights(-5), 1);
    assert.equal(clampNights(31), 30);
    assert.equal(clampNights(999), 30);
    assert.equal(clampNights(2.6), 3);
  });

  test('custom without a night count falls back to a short trip', () => {
    assert.equal(resolveTripNights({ duration: 'custom' }).target, 4);
  });
});

describe('budget calculation', () => {
  const rome = getCityCostEstimate('FCO');
  assert.ok(rome);

  test('local costs scale with nights and are rounded to 1000 Ft', () => {
    const one = estimateLocalCosts(rome, 1);
    const five = estimateLocalCosts(rome, 5);
    assert.equal(one.dailySpendTotalHuf, rome.avgDailySpendHuf);
    assert.equal(five.dailySpendTotalHuf, rome.avgDailySpendHuf * 5);
    assert.equal(five.stayTotalHuf, rome.avgStayPerNightHuf * 5);
    for (const n of [1, 3, 7, 14, 30]) {
      const { stayTotalHuf, dailySpendTotalHuf } = estimateLocalCosts(rome, n);
      assert.equal(stayTotalHuf % 1000, 0);
      assert.equal(dailySpendTotalHuf % 1000, 0);
    }
  });

  test('long stays get weekly/monthly discounts on accommodation', () => {
    assert.equal(stayDiscountFactor(6), 1);
    assert.equal(stayDiscountFactor(7), 0.92);
    assert.equal(stayDiscountFactor(14), 0.85);
    assert.equal(stayDiscountFactor(21), 0.8);
    const perNight = (n: number) => estimateLocalCosts(rome, n).stayTotalHuf / n;
    assert.ok(perNight(30) < perNight(7));
    assert.ok(perNight(7) < perNight(3));
  });

  test('every generated deal adds up and matches the requested nights', () => {
    for (const nights of [1, 2, 5, 9, 17, 30]) {
      const deals = generateMockCandidates(custom(nights));
      assert.ok(deals.length > 0, `no deals for ${nights} nights`);
      for (const deal of deals) {
        assert.equal(deal.durationNights, nights);
        assert.equal(deal.totalEstimatedHuf, deal.flightPriceHuf + deal.stayTotalHuf + deal.dailySpendTotalHuf);
        assert.ok(deal.id.endsWith(`-${nights}`), 'id must encode nights so different lengths never collide');
      }
    }
  });

  test('a longer trip to the same place on the same airline costs more in total', () => {
    const byKey = (n: number) =>
      new Map(generateMockCandidates(custom(n)).map((d) => [`${d.airportCode}|${d.airlineName}`, d]));
    const short = byKey(3);
    const long = byKey(12);
    for (const [key, deal] of short) {
      const longer = long.get(key);
      if (!longer) continue;
      assert.ok(longer.stayTotalHuf > deal.stayTotalHuf, key);
      assert.ok(longer.totalEstimatedHuf > deal.totalEstimatedHuf, key);
    }
  });

  test('deals within budget are never flagged, over-budget ones always are', async () => {
    const budgetHuf = 150_000;
    const deals = await mockDealProvider.searchDeals({ ...custom(4), budgetHuf, region: 'anywhere' });
    for (const deal of deals) {
      assert.equal(!!deal.overBudget, deal.totalEstimatedHuf > budgetHuf, deal.id);
    }
  });

  test('onboarding budget maps to a fitting trip length', () => {
    assert.equal(durationForBudget(65_000), 'weekend');
    assert.equal(durationForBudget(120_000), 'weekend');
    assert.equal(durationForBudget(220_000), 'short_trip');
    assert.equal(durationForBudget(400_000), 'one_week');
    assert.deepEqual(buildOnboardingSearch('VIE', 220_000), {
      origin: 'VIE',
      budgetHuf: 220_000,
      region: 'anywhere',
      duration: 'short_trip',
    });
  });
});

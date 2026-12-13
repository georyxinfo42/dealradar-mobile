import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { AirportCode, DealSearchInput, DurationPreset, Region } from '../src/types/deals';
import { selectDealsForBudget } from '../src/lib/providers/dealSelection';
import { mockDealProvider } from '../src/lib/providers/mockDealProvider';
import { ids, makeDeal } from './fixtures';

const ORIGINS: AirportCode[] = ['BUD', 'VIE', 'BTS'];
const REGIONS: Region[] = ['europe', 'asia', 'middle_east', 'anywhere'];
const DURATIONS: DurationPreset[] = ['weekend', 'short_trip', 'one_week', 'two_weeks', 'custom'];

describe('sparse results fallback', () => {
  test('Asia on a tiny budget still returns the nearest over-budget options', async () => {
    const deals = await mockDealProvider.searchDeals({
      budgetHuf: 20_000,
      origin: 'BUD',
      region: 'asia',
      duration: 'weekend',
    });
    assert.ok(deals.length >= 3, `expected at least 3 alternatives, got ${deals.length}`);
    assert.ok(deals.every((d) => d.overBudget === true));
    assert.ok(deals.every((d) => d.region === 'asia'));
    const totals = deals.map((d) => d.totalEstimatedHuf);
    assert.deepEqual(totals, [...totals].sort((a, b) => a - b), 'alternatives must be smallest overage first');
  });

  test('no origin / region / length / budget combination comes back empty', async () => {
    for (const origin of ORIGINS) {
      for (const region of REGIONS) {
        for (const duration of DURATIONS) {
          for (const budgetHuf of [20_000, 120_000, 3_000_000]) {
            const input: DealSearchInput = {
              origin,
              region,
              duration,
              budgetHuf,
              ...(duration === 'custom' ? { customNights: 30 } : {}),
            };
            const deals = await mockDealProvider.searchDeals(input);
            assert.ok(deals.length > 0, `empty result for ${JSON.stringify(input)}`);
          }
        }
      }
    }
  });

  test('a few exact matches are topped up with stretch options', () => {
    const candidates = [
      makeDeal({ id: 'a', flightPriceHuf: 10_000 }), // 100k total
      makeDeal({ id: 'b', flightPriceHuf: 20_000 }), // 110k
      makeDeal({ id: 'over-big', flightPriceHuf: 200_000 }),
      makeDeal({ id: 'over-small', flightPriceHuf: 30_000 }),
      makeDeal({ id: 'over-mid', flightPriceHuf: 60_000 }),
    ];
    const result = selectDealsForBudget(candidates, 110_000);
    assert.deepEqual(ids(result), ['a', 'b', 'over-small', 'over-mid', 'over-big']);
    assert.deepEqual(
      result.map((d) => !!d.overBudget),
      [false, false, true, true, true],
    );
    assert.equal(candidates[2].overBudget, undefined, 'input deals must not be mutated');
  });

  test('plenty of exact matches means no over-budget padding', () => {
    const candidates = Array.from({ length: 10 }, (_, i) => makeDeal({ id: `d${i}`, flightPriceHuf: 1_000 * i }));
    candidates.push(makeDeal({ id: 'pricey', flightPriceHuf: 900_000 }));
    const result = selectDealsForBudget(candidates, 500_000);
    assert.equal(result.length, 10);
    assert.ok(result.every((d) => !d.overBudget));
  });

  test('exact matches are ordered by cost per night', () => {
    const result = selectDealsForBudget(
      [
        makeDeal({ id: 'short-cheap', durationNights: 2, flightPriceHuf: 10_000 }), // 50k/night
        makeDeal({ id: 'long-value', durationNights: 7, flightPriceHuf: 40_000 }), // ~18.6k/night
      ],
      1_000_000,
    );
    assert.deepEqual(ids(result.filter((d) => !d.overBudget)), ['long-value', 'short-cheap']);
  });
});

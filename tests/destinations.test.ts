import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { DealSearchInput } from '../src/types/deals';
import { CITY_COST_ESTIMATES } from '../src/lib/data/cityCostEstimates';
import {
  COUNTRY_FLAGS,
  DESTINATION_COUNTRIES,
  DESTINATION_COUNTRY_NAMES,
  HUB_COORDS,
  getDestinationCountry,
} from '../src/lib/data/destinationGeo';
import { arcPath, fitFrame, graticule, nearestPoint, project } from '../src/lib/map/mapProjection';
import { generateMockCandidates, matchesDestination, mockDealProvider } from '../src/lib/providers/mockDealProvider';
import { refineDealsForSearch } from '../src/lib/providers/dealSelection';
import { dealSearchSchema, normalizeCountries } from '../src/lib/validation/dealSearch';
import { formatDestinationFilter } from '../src/lib/format';
import { makeDeal } from './fixtures';

const search = (extra: Partial<DealSearchInput> = {}): DealSearchInput => ({
  budgetHuf: 3_000_000,
  origin: 'BUD',
  region: 'anywhere',
  duration: 'weekend',
  ...extra,
});

describe('destination dataset', () => {
  test('every destination airport has map coordinates and every country a flag', () => {
    for (const [iata, city] of Object.entries(CITY_COST_ESTIMATES)) {
      assert.ok(HUB_COORDS[iata], `missing coordinates for ${iata}`);
      assert.ok(COUNTRY_FLAGS[city.countryHu], `missing flag for ${city.countryHu}`);
    }
  });

  test('countries are unique, single-region, and list every city once', () => {
    const fromDataset = new Set(Object.values(CITY_COST_ESTIMATES).map((c) => c.countryHu));
    assert.equal(DESTINATION_COUNTRIES.length, fromDataset.size);
    assert.equal(new Set(DESTINATION_COUNTRY_NAMES).size, DESTINATION_COUNTRY_NAMES.length);
    for (const country of DESTINATION_COUNTRIES) {
      const cities = Object.values(CITY_COST_ESTIMATES).filter((c) => c.countryHu === country.name);
      assert.ok(cities.every((c) => c.region === country.region), country.name);
      assert.equal(new Set(country.hubs.map((h) => h.city)).size, country.hubs.length, country.name);
    }
    // Isztambul has two airports (IST, SAW) but one pin.
    assert.equal(getDestinationCountry('Törökország')?.hubs.length, 1);
    assert.equal(getDestinationCountry('Olaszország')?.hubs.length, 4);
  });

  test('coordinates are plausible longitude/latitude pairs', () => {
    for (const [iata, { lon, lat }] of Object.entries(HUB_COORDS)) {
      assert.ok(lon > -30 && lon < 150 && lat > -15 && lat < 60, iata);
    }
  });
});

describe('country filter', () => {
  test('only the picked countries come back, even when nothing fits the budget', async () => {
    const deals = await mockDealProvider.searchDeals(search({ budgetHuf: 20_000, countries: ['Japán'] }));
    assert.ok(deals.length > 0, 'nearest over-budget options must still be offered');
    assert.ok(deals.every((d) => d.destinationCountry === 'Japán'));
  });

  test('picked countries override the region filter', () => {
    const deals = generateMockCandidates(search({ region: 'europe', countries: ['Thaiföld', 'Görögország'] }));
    assert.deepEqual([...new Set(deals.map((d) => d.destinationCountry))].sort(), ['Görögország', 'Thaiföld']);
    assert.equal(matchesDestination({ region: 'europe', countries: [] }, { region: 'asia', countryHu: 'Japán' }), false);
    assert.equal(matchesDestination({ region: 'europe' }, { region: 'europe', countryHu: 'Málta' }), true);
  });

  test('a country search lists every carrier, like a region search', () => {
    const narrowed = generateMockCandidates(search({ countries: ['Olaszország'] }));
    const broad = generateMockCandidates(search()).filter((d) => d.destinationCountry === 'Olaszország');
    assert.ok(narrowed.length > broad.length);
  });

  test('live responses are filtered to the picked countries', () => {
    const deals = [
      makeDeal({ id: 'it', destinationCountry: 'Olaszország' }),
      makeDeal({ id: 'gr', destinationCountry: 'Görögország' }),
    ];
    assert.deepEqual(
      refineDealsForSearch(deals, search({ countries: ['Görögország'] })).map((d) => d.id),
      ['gr'],
    );
    assert.equal(refineDealsForSearch(deals, search()).length, 2);
  });

  test('validation dedupes, orders and drops an empty selection; unknown countries are rejected', () => {
    assert.deepEqual(normalizeCountries(['Japán', 'Olaszország', 'Japán']), ['Olaszország', 'Japán']);
    assert.equal(normalizeCountries([]), undefined);
    assert.equal(normalizeCountries(undefined), undefined);

    const base = { budgetHuf: 200_000, origin: 'BUD', region: 'anywhere', duration: 'weekend' };
    const empty = dealSearchSchema.safeParse({ ...base, countries: [] });
    assert.ok(empty.success);
    assert.equal('countries' in empty.data, false);

    const picked = dealSearchSchema.safeParse({ ...base, countries: ['Málta', 'Málta'] });
    assert.ok(picked.success);
    assert.deepEqual(picked.data.countries, ['Málta']);

    const bad = dealSearchSchema.safeParse({ ...base, countries: ['Atlantisz'] });
    assert.equal(bad.success, false);
  });

  test('the summary names the countries or the region', () => {
    assert.equal(formatDestinationFilter({ region: 'asia' }), 'Ázsia');
    assert.equal(formatDestinationFilter({ region: 'anywhere', countries: ['Málta'] }), 'Málta');
    assert.equal(formatDestinationFilter({ region: 'anywhere', countries: ['Málta', 'Japán', 'Omán'] }), 'Málta +2');
  });
});

describe('map projection', () => {
  const europe = DESTINATION_COUNTRIES.filter((c) => c.region === 'europe').flatMap((c) => c.hubs);

  test('a fitted frame keeps every point inside the padded box', () => {
    const frame = fitFrame(europe, 340, 220, { paddingPx: 30 });
    for (const hub of europe) {
      const { x, y } = project(frame, hub);
      assert.ok(x >= 29.9 && x <= 310.1 && y >= 29.9 && y <= 190.1, `${hub.iata} at ${x},${y}`);
    }
  });

  test('north is up and east is right', () => {
    const frame = fitFrame(europe, 340, 220);
    const london = project(frame, HUB_COORDS.LTN);
    const athens = project(frame, HUB_COORDS.ATH);
    assert.ok(london.y < athens.y);
    assert.ok(london.x < athens.x);
  });

  test('a lone point is centred, not blown up', () => {
    const frame = fitFrame([HUB_COORDS.MLA], 300, 200);
    const malta = project(frame, HUB_COORDS.MLA);
    assert.ok(Math.abs(malta.x - 150) < 0.01 && Math.abs(malta.y - 100) < 0.01);
    assert.ok(Number.isFinite(frame.scale) && frame.scale > 0);
  });

  test('taps snap to the nearest pin within reach', () => {
    const pins = [
      { x: 10, y: 10 },
      { x: 50, y: 50 },
    ];
    assert.equal(nearestPoint(pins, { x: 40, y: 45 }, 30), 1);
    assert.equal(nearestPoint(pins, { x: 14, y: 8 }, 30), 0);
    assert.equal(nearestPoint(pins, { x: 200, y: 200 }, 30), -1);
    assert.equal(nearestPoint([], { x: 0, y: 0 }, 30), -1);
  });

  test('grid lines are multiples of the step and lie within the view', () => {
    const frame = fitFrame(europe, 340, 220);
    const { lons, lats } = graticule(frame, 10);
    assert.ok(lons.length > 0 && lats.length > 0);
    for (const lon of lons) {
      assert.ok(Number.isInteger(lon / 10), String(lon));
      const x = project(frame, { lon, lat: 0 }).x;
      assert.ok(x >= 0 && x <= 340);
    }
  });

  test('flight arcs are quadratic SVG paths between the two points', () => {
    assert.match(arcPath({ x: 0, y: 100 }, { x: 200, y: 100 }), /^M0 100 Q100 \d+(\.\d)? 200 100$/);
    // Both directions bow upwards (smaller screen y), so return arcs look the same.
    for (const [from, to] of [
      [{ x: 0, y: 100 }, { x: 200, y: 100 }],
      [{ x: 200, y: 100 }, { x: 0, y: 100 }],
    ]) {
      const controlY = Number(/Q-?[\d.]+ (-?[\d.]+)/.exec(arcPath(from, to))?.[1]);
      assert.ok(controlY < 100, `arc ${JSON.stringify(from)} → ${JSON.stringify(to)} bows upwards`);
    }
  });
});

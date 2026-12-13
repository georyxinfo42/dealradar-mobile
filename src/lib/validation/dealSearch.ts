import { z } from 'zod';
import {
  CUSTOM_NIGHTS_MAX,
  CUSTOM_NIGHTS_MIN,
  TRAVELERS_MAX,
  TRAVELERS_MIN,
  type DealSearchInput,
} from '../../types/deals';
import { DESTINATION_COUNTRY_NAMES, isKnownCountry } from '../data/destinationGeo';

export const BUDGET_MIN_HUF = 20_000;
export const BUDGET_MAX_HUF = 3_000_000;

/** Known countries only, deduplicated, in dataset order; empty means "no country filter". */
export function normalizeCountries(countries: readonly string[] | undefined): string[] | undefined {
  if (!countries || countries.length === 0) return undefined;
  const picked = new Set(countries);
  const ordered = DESTINATION_COUNTRY_NAMES.filter((name) => picked.has(name));
  return ordered.length > 0 ? ordered : undefined;
}

export const dealSearchSchema = z
  .object({
    budgetHuf: z
      .number({ error: 'Számot adj meg.' })
      .int({ error: 'Csak egész szám lehet.' })
      .min(BUDGET_MIN_HUF, { error: 'Minimum 20 000 Ft.' })
      .max(BUDGET_MAX_HUF, { error: 'Maximum 3 000 000 Ft.' }),
    origin: z.enum(['BUD', 'VIE', 'BTS'], { error: 'Válassz repteret.' }),
    region: z.enum(['europe', 'asia', 'middle_east', 'anywhere'], { error: 'Válassz úti célt.' }),
    duration: z.enum(['weekend', 'short_trip', 'one_week', 'two_weeks', 'custom'], {
      error: 'Válassz időtartamot.',
    }),
    customNights: z
      .number({ error: 'Számot adj meg.' })
      .int({ error: 'Csak egész szám lehet.' })
      .min(CUSTOM_NIGHTS_MIN, { error: `${CUSTOM_NIGHTS_MIN}–${CUSTOM_NIGHTS_MAX} éj között.` })
      .max(CUSTOM_NIGHTS_MAX, { error: `${CUSTOM_NIGHTS_MIN}–${CUSTOM_NIGHTS_MAX} éj között.` })
      .optional(),
    travelers: z
      .number({ error: 'Számot adj meg.' })
      .int({ error: 'Csak egész szám lehet.' })
      .min(TRAVELERS_MIN, { error: `${TRAVELERS_MIN}–${TRAVELERS_MAX} fő között.` })
      .max(TRAVELERS_MAX, { error: `${TRAVELERS_MIN}–${TRAVELERS_MAX} fő között.` })
      .optional(),
    countries: z
      .array(z.string().refine(isKnownCountry, { error: 'Ismeretlen ország.' }))
      .max(DESTINATION_COUNTRY_NAMES.length)
      .optional(),
  })
  .refine((input) => input.duration !== 'custom' || input.customNights !== undefined, {
    path: ['customNights'],
    error: 'Add meg az éjszakák számát.',
  })
  // Drop values that mean nothing for this search so cache keys stay stable.
  .transform(({ customNights, travelers, countries, ...rest }): DealSearchInput => {
    const picked = normalizeCountries(countries);
    return {
      ...rest,
      ...(rest.duration === 'custom' ? { customNights } : {}),
      ...(travelers !== undefined ? { travelers } : {}),
      ...(picked ? { countries: picked } : {}),
    };
  }) satisfies z.ZodType<DealSearchInput>;

import { z } from 'zod';
import { CUSTOM_NIGHTS_MAX, CUSTOM_NIGHTS_MIN, type DealSearchInput } from '../../types/deals';

export const BUDGET_MIN_HUF = 20_000;
export const BUDGET_MAX_HUF = 3_000_000;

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
  })
  .refine((input) => input.duration !== 'custom' || input.customNights !== undefined, {
    path: ['customNights'],
    error: 'Add meg az éjszakák számát.',
  })
  // customNights only means something for `custom`; drop it otherwise so cache keys stay stable.
  .transform(({ customNights, ...rest }): DealSearchInput =>
    rest.duration === 'custom' ? { ...rest, customNights } : rest,
  ) satisfies z.ZodType<DealSearchInput>;

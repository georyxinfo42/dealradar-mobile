import { z } from 'zod';
import type { DealSearchInput } from '../../types/deals';

export const BUDGET_MIN_HUF = 20_000;
export const BUDGET_MAX_HUF = 3_000_000;

export const dealSearchSchema = z.object({
  budgetHuf: z
    .number({ error: 'A keretet számként add meg.' })
    .int({ error: 'A keret csak egész szám lehet.' })
    .min(BUDGET_MIN_HUF, { error: 'A keret legalább 20 000 Ft legyen.' })
    .max(BUDGET_MAX_HUF, { error: 'A keret legfeljebb 3 000 000 Ft lehet.' }),
  origin: z.enum(['BUD', 'VIE', 'BTS'], {
    error: 'Válassz indulási repteret: Budapest, Bécs vagy Pozsony.',
  }),
  region: z.enum(['europe', 'asia', 'middle_east', 'anywhere'], {
    error: 'Válassz érvényes úti célt.',
  }),
  duration: z.enum(['weekend', 'short_trip', 'one_week'], {
    error: 'Válassz érvényes utazási időtartamot.',
  }),
}) satisfies z.ZodType<DealSearchInput>;

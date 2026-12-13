import { z } from 'zod';
import type { DealSearchInput, DealSearchResult } from '../../src/types/deals';
import { dealSearchSchema } from '../../src/lib/validation/dealSearch';

export interface DealsRouteResult {
  status: number;
  body: unknown;
}

const DEFAULT_BUDGET_HUF = 3_000_000;

/** Query-string numbers: empty means missing, anything else must be numeric. */
const optionalNumber = z.preprocess(
  (value) => (value === undefined || value === '' ? undefined : Number(value)),
  z.number().optional(),
);

const querySchema = z.object({
  origin: z.string().trim().toUpperCase().default('BUD'),
  currency: z.string().trim().toUpperCase().default('HUF'),
  travelers: optionalNumber,
  budget: optionalNumber,
  region: z.string().trim().default('anywhere'),
  duration: z.string().trim().optional(),
  nights: optionalNumber,
  countries: z.string().optional(),
});

/**
 * Turns `GET /api/deals` query params (or a `POST` JSON body in the app's own
 * `DealSearchInput` shape) into a validated search. Only HUF is supported.
 *
 * Query: origin=BUD|VIE|BTS, currency=HUF, travelers=1–9, budget (HUF/person),
 * region, duration (preset or "custom"), nights (custom length), countries (comma list).
 * Without duration, `nights` alone selects a custom length; with neither, a short trip.
 */
export function parseDealsQuery(params: URLSearchParams): { input: DealSearchInput } | { error: string } {
  const raw = querySchema.safeParse(Object.fromEntries(params));
  if (!raw.success) return { error: 'Invalid query parameters.' };
  const q = raw.data;
  if (q.currency !== 'HUF') return { error: 'Only currency=HUF is supported.' };

  const duration = q.duration ?? (q.nights !== undefined ? 'custom' : 'short_trip');
  const candidate = {
    budgetHuf: q.budget ?? DEFAULT_BUDGET_HUF,
    origin: q.origin,
    region: q.region,
    duration,
    ...(duration === 'custom' && q.nights !== undefined ? { customNights: q.nights } : {}),
    ...(q.travelers !== undefined ? { travelers: q.travelers } : {}),
    ...(q.countries ? { countries: q.countries.split(',').map((c) => c.trim()).filter(Boolean) } : {}),
  };
  return validate(candidate);
}

export function parseDealsBody(body: unknown): { input: DealSearchInput } | { error: string } {
  return validate(body);
}

function validate(candidate: unknown): { input: DealSearchInput } | { error: string } {
  const parsed = dealSearchSchema.safeParse(candidate);
  if (!parsed.success) {
    return { error: parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ') };
  }
  return { input: parsed.data };
}

export interface DealSearcher {
  search(input: DealSearchInput): Promise<DealSearchResult>;
}

export async function handleDealsSearch(
  parsed: { input: DealSearchInput } | { error: string },
  provider: DealSearcher,
): Promise<DealsRouteResult> {
  if ('error' in parsed) return { status: 400, body: { error: parsed.error } };
  const result = await provider.search(parsed.input);
  return {
    status: 200,
    body: { ...result, currency: 'HUF', travelers: parsed.input.travelers ?? 1 },
  };
}

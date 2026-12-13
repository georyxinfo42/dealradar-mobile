import { z } from 'zod';

const dealId = z.string({ error: 'Hiányzik az ajánlat azonosítója.' }).trim().min(1).max(100);
const destinationCity = z
  .string({ error: 'Hiányzik az úti cél.' })
  .trim()
  .min(1, { error: 'Hiányzik az úti cél.' })
  .max(80);
const durationNights = z
  .number({ error: 'Az éjszakák számát számként add meg.' })
  .int()
  .min(1, { error: 'Legalább 1 éjszaka kell.' })
  .max(30, { error: 'Legfeljebb 30 éjszakás útitervet készítünk.' });

export const checkoutSchema = z.object({ dealId, destinationCity, durationNights });

export const itineraryRequestSchema = z.object({
  dealId,
  destinationCity,
  durationNights,
  destinationCountry: z.string().trim().max(80).optional(),
  airportCode: z.string().trim().max(4).optional(),
  dailySpendTotalHuf: z.number().nonnegative().max(10_000_000).optional(),
  transferNote: z.string().trim().max(300).optional(),
  tags: z.array(z.string().trim().max(40)).max(10).optional(),
  travelers: z.number().int().min(1).max(9).optional(),
  sessionId: z.string().trim().max(255).optional(),
});

export function toFieldErrors(error: z.ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

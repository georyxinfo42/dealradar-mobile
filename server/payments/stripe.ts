import { z } from 'zod';
import { ITINERARY_PRICE_HUF } from '../../src/types/itinerary';

const STRIPE_API = 'https://api.stripe.com/v1';
const TIMEOUT_MS = 10_000;

/** Stripe counts HUF in fillér: 2 490 Ft = 249 000. */
export const ITINERARY_UNIT_AMOUNT = ITINERARY_PRICE_HUF * 100;

export function getStripeSecretKey(): string | undefined {
  return process.env.STRIPE_SECRET_KEY?.trim() || undefined;
}

export interface ItineraryCheckoutInput {
  dealId: string;
  destinationCity: string;
  durationNights: number;
  appUrl: string;
}

const sessionSchema = z.object({
  id: z.string(),
  url: z.string().nullable().optional(),
  payment_status: z.string().optional(),
  metadata: z.record(z.string(), z.string()).nullable().optional(),
});

export type StripeSession = z.infer<typeof sessionSchema>;

async function stripeRequest(secretKey: string, path: string, init: RequestInit = {}): Promise<StripeSession> {
  const response = await fetch(`${STRIPE_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...init.headers,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && data.error && typeof data.error === 'object' && 'message' in data.error
        ? String(data.error.message)
        : `HTTP ${response.status}`;
    throw new Error(`Stripe API error: ${message}`);
  }
  return sessionSchema.parse(data);
}

export async function createItineraryCheckoutSession(
  secretKey: string,
  input: ItineraryCheckoutInput,
): Promise<{ id: string; url: string }> {
  const base = input.appUrl.replace(/\/+$/, '');
  const body = new URLSearchParams({
    mode: 'payment',
    locale: 'auto',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'huf',
    'line_items[0][price_data][unit_amount]': String(ITINERARY_UNIT_AMOUNT),
    'line_items[0][price_data][product_data][name]': `Részletes útiterv – ${input.destinationCity}`,
    'line_items[0][price_data][product_data][description]': `${input.durationNights} éjszakás, órára lebontott magyar nyelvű útiterv`,
    'metadata[dealId]': input.dealId,
    'metadata[destinationCity]': input.destinationCity,
    'metadata[durationNights]': String(input.durationNights),
    success_url: `${base}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?checkout=cancel`,
  });

  const session = await stripeRequest(secretKey, '/checkout/sessions', { method: 'POST', body });
  if (!session.url) throw new Error('Stripe did not return a checkout URL');
  return { id: session.id, url: session.url };
}

export async function retrieveCheckoutSession(secretKey: string, sessionId: string): Promise<StripeSession> {
  return stripeRequest(secretKey, `/checkout/sessions/${encodeURIComponent(sessionId)}`);
}

import { z } from 'zod';
import { TRAVELERS_MAX, TRAVELERS_MIN, type TravelDeal } from '../../types/deals';
import type { Itinerary } from '../../types/itinerary';

/**
 * Runtime shapes for data that crosses a trust boundary: API responses and
 * values read back from device storage (which may come from an older app version).
 */

const airportCode = z.enum(['BUD', 'VIE', 'BTS']);

/** Calendar day, YYYY-MM-DD. */
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const travelDealSchema = z.object({
  id: z.string().min(1),
  destinationCity: z.string(),
  destinationCountry: z.string(),
  airportCode: z.string(),
  region: z.enum(['europe', 'asia', 'middle_east']),
  origin: airportCode,
  durationNights: z.number().int().positive(),
  flightPriceHuf: z.number().nonnegative(),
  stayTotalHuf: z.number().nonnegative(),
  dailySpendTotalHuf: z.number().nonnegative(),
  totalEstimatedHuf: z.number().nonnegative(),
  transferNote: z.string().optional(),
  aiHighlightHu: z.string(),
  bookingUrl: z.string(),
  tags: z.array(z.string()),
  airlineName: z.string().optional(),
  stopsCount: z.number().int().nonnegative().optional(),
  viaAirport: z.string().optional(),
  fareTier: z.enum(['budget', 'standard', 'comfort']).optional(),
  typicalFlightPriceHuf: z.number().nonnegative().optional(),
  overBudget: z.boolean().optional(),
  travelers: z.number().int().min(TRAVELERS_MIN).max(TRAVELERS_MAX).optional(),
  departDate: isoDay.optional(),
  returnDate: isoDay.optional(),
}) satisfies z.ZodType<TravelDeal>;

export const dealSearchResponseSchema = z.object({
  deals: z.array(travelDealSchema),
  isFallback: z.boolean().optional(),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

const itinerarySlotSchema = z.object({
  time: z.string(),
  activity: z.string(),
  tip: z.string().optional(),
});

export const itinerarySchema = z.object({
  destinationCity: z.string(),
  durationNights: z.number().int().positive(),
  summary: z.string(),
  airportTransfer: z.string(),
  days: z.array(
    z.object({
      day: z.number().int(),
      title: z.string(),
      slots: z.array(itinerarySlotSchema),
    }),
  ),
  foodTips: z.array(z.string()),
  savingTips: z.array(z.string()),
  source: z.enum(['ai', 'template']),
}) satisfies z.ZodType<Itinerary>;

export const airportCodeSchema = airportCode;

export const travelStyleSchema = z.enum(['budget', 'balanced', 'comfort']);

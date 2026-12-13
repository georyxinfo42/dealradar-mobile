export const ITINERARY_PRICE_HUF = 2_490;

export interface ItinerarySlot {
  /** e.g. "09:00" */
  time: string;
  activity: string;
  tip?: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  slots: ItinerarySlot[];
}

export interface Itinerary {
  destinationCity: string;
  durationNights: number;
  summary: string;
  airportTransfer: string;
  days: ItineraryDay[];
  foodTips: string[];
  savingTips: string[];
  /** 'ai' when written by Claude, 'template' for the built-in fallback. */
  source: 'ai' | 'template';
}

/** Trip context the client sends along; the server treats it as hints only. */
export interface ItineraryRequest {
  dealId: string;
  destinationCity: string;
  destinationCountry?: string;
  airportCode?: string;
  durationNights: number;
  dailySpendTotalHuf?: number;
  transferNote?: string;
  tags?: string[];
  /** Group size (2+); missing means one traveler. A hint only. */
  travelers?: number;
  /** Stripe Checkout session id, required when payments are enabled. */
  sessionId?: string;
}

export type CheckoutResponse = { demoMode: true } | { demoMode: false; url: string };

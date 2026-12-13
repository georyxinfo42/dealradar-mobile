import { z } from 'zod';
import type { TravelDeal } from '../../src/types/deals';

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const MODEL = 'claude-haiku-4-5';
const TIMEOUT_MS = 6_000;
export const AI_TOP_N = 6;
const MAX_HIGHLIGHT_LENGTH = 120;

const SYSTEM_PROMPT = `Magyar budget utazóknak írsz rövid ajánlókat.
Minden úthoz pontosan 1 tömör, gyakorlatias magyar mondatot írj (legfeljebb 90 karakter), amely konkrét előnyt vagy buktatót említ: valódi ár-érték, poggyász- vagy transzferköltség, időzítés/szezon.
Ne ismételd el a teljes árat, ne használj emojit, ne túlozz.
Csak egy JSON tömböt adj vissza, semmi mást: [{"id": "...", "aiHighlightHu": "..."}]`;

const messagesResponseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});

const highlightsSchema = z.array(
  z.object({ id: z.string(), aiHighlightHu: z.string().trim().min(1) }),
);

export interface EnrichResult {
  deals: TravelDeal[];
  /** False only when an AI call was attempted and failed. */
  ok: boolean;
}

function toPromptPayload(deals: TravelDeal[]) {
  return deals.map((d) => ({
    id: d.id,
    cel: `${d.destinationCity}, ${d.destinationCountry} (${d.airportCode})`,
    indulas: d.origin,
    ejszaka: d.durationNights,
    repjegyFt: d.flightPriceHuf,
    szallasFt: d.stayTotalHuf,
    koltopenzFt: d.dailySpendTotalHuf,
    osszesenFt: d.totalEstimatedHuf,
    transzfer: d.transferNote ?? null,
    cimkek: d.tags,
    legitarsasag: d.airlineName ?? null,
    atszallas: d.stopsCount ?? null,
    keretFelett: d.overBudget ?? false,
  }));
}

function extractJsonArray(text: string): unknown {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end <= start) throw new Error('No JSON array in AI response');
  return JSON.parse(text.slice(start, end + 1));
}

async function fetchHighlights(apiKey: string, deals: TravelDeal[]): Promise<Map<string, string>> {
  const response = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: JSON.stringify(toPromptPayload(deals)) }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Anthropic API responded with ${response.status}`);
  }

  const { content } = messagesResponseSchema.parse(await response.json());
  const text = content
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('');

  const highlights = highlightsSchema.parse(extractJsonArray(text));
  return new Map(highlights.map((h) => [h.id, h.aiHighlightHu.slice(0, MAX_HIGHLIGHT_LENGTH)]));
}

/**
 * Adds a Claude-written Hungarian highlight to the top deals. Never throws and
 * never blocks longer than the timeout: on any failure the deals come back unchanged.
 */
export async function enrichDeals(deals: TravelDeal[]): Promise<EnrichResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || deals.length === 0) return { deals, ok: true };

  const top = deals.slice(0, AI_TOP_N);
  try {
    const highlights = await fetchHighlights(apiKey, top);
    return {
      deals: deals.map((deal) => {
        const highlight = highlights.get(deal.id);
        return highlight ? { ...deal, aiHighlightHu: highlight } : deal;
      }),
      ok: true,
    };
  } catch (err) {
    console.warn('[enrichDeals] AI kiegészítés kihagyva:', err);
    return { deals, ok: false };
  }
}

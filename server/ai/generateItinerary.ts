import { z } from 'zod';
import type { Itinerary } from '../../src/types/itinerary';
import {
  buildTemplateItinerary,
  dailyBudgetHuf,
  type ItineraryInput,
} from '../../src/lib/itinerary/templateItinerary';

export type { ItineraryInput };

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';
const MODEL = 'claude-haiku-4-5-20251001';
const TIMEOUT_MS = 30_000;

const SYSTEM_PROMPT = `Tapasztalt magyar budget utazási tervező vagy. Gyakorlatias, órára lebontott útitervet írsz magyar utazóknak, természetes, tömör magyar nyelven.
Szabályok:
- Az első nap az érkezés, az utolsó a hazautazás napja. Napi 4–6 idősáv ("HH:MM").
- Konkrét, létező helyeket, negyedeket és látnivalókat említs; ne találj ki árakat, ha bizonytalan vagy, írj "kb." becslést forintban.
- A reptér–belváros bejutásnál a legolcsóbb tömegközlekedési módot írd le (járat, kb. ár, menetidő), és azt is, mikor éri meg inkább a taxi.
- Étteremtippeknél helyi, olcsó típusú helyeket és fogásokat ajánlj, ne turistacsapdákat.
- Ne használj emojit, ne túlozz.
Csak egyetlen JSON objektumot adj vissza, semmi mást, ebben a formában:
{"summary": "...", "airportTransfer": "...", "days": [{"day": 1, "title": "...", "slots": [{"time": "09:00", "activity": "...", "tip": "..."}]}], "foodTips": ["..."], "savingTips": ["..."]}`;

const messagesResponseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
});

const aiItinerarySchema = z.object({
  summary: z.string().trim().min(1).max(600),
  airportTransfer: z.string().trim().min(1).max(800),
  days: z
    .array(
      z.object({
        day: z.number().int().min(1),
        title: z.string().trim().min(1).max(120),
        slots: z
          .array(
            z.object({
              time: z.string().trim().min(1).max(20),
              activity: z.string().trim().min(1).max(400),
              tip: z.string().trim().max(300).optional(),
            }),
          )
          .min(1)
          .max(10),
      }),
    )
    .min(1)
    .max(15),
  foodTips: z.array(z.string().trim().min(1).max(300)).max(8),
  savingTips: z.array(z.string().trim().min(1).max(300)).max(8),
});

function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('No JSON object in AI response');
  return JSON.parse(text.slice(start, end + 1));
}

function buildUserPrompt(input: ItineraryInput): string {
  const daily = dailyBudgetHuf(input);
  return JSON.stringify({
    celvaros: input.destinationCity,
    orszag: input.destinationCountry ?? null,
    erkezesiReptér: input.airportCode ?? null,
    ejszakak: input.durationNights,
    napokSzama: input.durationNights + 1,
    napiKoltopenzFt: daily ?? null,
    hazaiTranszfer: input.transferNote ?? null,
    erdeklodes: input.tags ?? [],
    utazokSzama: input.travelers ?? 1,
  });
}

async function generateWithClaude(apiKey: string, input: ItineraryInput): Promise<Itinerary> {
  const days = input.durationNights + 1;
  const response = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: Math.min(8_000, 1_000 + days * 700),
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildUserPrompt(input) }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Anthropic API responded with ${response.status}`);

  const { content } = messagesResponseSchema.parse(await response.json());
  const text = content
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('');
  const parsed = aiItinerarySchema.parse(extractJsonObject(text));

  return {
    destinationCity: input.destinationCity,
    durationNights: input.durationNights,
    ...parsed,
    days: parsed.days.map((d, i) => ({ ...d, day: i + 1 })),
    source: 'ai',
  };
}

/**
 * Writes a Hungarian day-by-day itinerary with Claude when ANTHROPIC_API_KEY is
 * set, falling back to the built-in template on a missing key or any failure.
 */
export async function generateItinerary(input: ItineraryInput): Promise<Itinerary> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return buildTemplateItinerary(input);
  try {
    return await generateWithClaude(apiKey, input);
  } catch (err) {
    console.warn('[generateItinerary] AI útiterv helyett sablon:', err);
    return buildTemplateItinerary(input);
  }
}

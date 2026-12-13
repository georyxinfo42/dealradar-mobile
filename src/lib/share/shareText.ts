import { Share } from 'react-native';
import type { TravelDeal } from '../../types/deals';
import type { Itinerary } from '../../types/itinerary';
import { ORIGIN_LABELS, formatHuf, formatStops } from '../format';
import { dealFlightUrl } from '../affiliate/buildAffiliateUrl';
import { groupTotalHuf, resolveTravelers } from '../travelers';

const APP_NAME = 'DealRadar';

/** Hungarian plain-text summary of a deal, suitable for WhatsApp, Messenger or Notes. */
export function buildDealShareMessage(deal: TravelDeal, budgetHuf?: number): string {
  const lines = [
    `${deal.destinationCity}, ${deal.destinationCountry} – ${deal.durationNights} éjszaka`,
    `Indulás: ${ORIGIN_LABELS[deal.origin]} (${deal.origin})${
      deal.airlineName ? ` · ${deal.airlineName}${deal.stopsCount !== undefined ? `, ${formatStops(deal.stopsCount).toLowerCase()}` : ''}` : ''
    }`,
    '',
    `Becsült teljes költség: kb. ${formatHuf(deal.totalEstimatedHuf)} / fő`,
    `• Repjegy: ${formatHuf(deal.flightPriceHuf)}`,
    `• Szállás: ${formatHuf(deal.stayTotalHuf)}`,
    `• Helyi költés: ${formatHuf(deal.dailySpendTotalHuf)}`,
  ];

  const travelers = resolveTravelers(deal);
  if (travelers > 1) {
    lines.push(`Összesen ${travelers} főre: kb. ${formatHuf(groupTotalHuf(deal))} (szobánként 2 fő)`);
  }

  if (budgetHuf) {
    const diff = budgetHuf - deal.totalEstimatedHuf;
    lines.push(
      diff >= 0
        ? `${formatHuf(diff)} marad a ${formatHuf(budgetHuf)}-os keretből.`
        : `${formatHuf(-diff)}-tal a ${formatHuf(budgetHuf)}-os keret felett.`,
    );
  }

  lines.push('', deal.aiHighlightHu, '', `Repjegy keresése: ${dealFlightUrl(deal)}`, '', `– ${APP_NAME}`);
  return lines.join('\n');
}

/** Day-by-day plan as plain text. */
export function buildItineraryShareMessage(itinerary: Itinerary): string {
  const lines = [
    `${itinerary.destinationCity} – ${itinerary.durationNights} éjszakás útiterv`,
    '',
    itinerary.summary,
    '',
    'Reptérről a belvárosba:',
    itinerary.airportTransfer,
  ];

  for (const day of itinerary.days) {
    lines.push('', `${day.day}. nap – ${day.title}`);
    for (const slot of day.slots) {
      lines.push(`${slot.time}  ${slot.activity}`);
      if (slot.tip) lines.push(`   Tipp: ${slot.tip}`);
    }
  }

  lines.push('', 'Evés olcsón:', ...itinerary.foodTips.map((t) => `• ${t}`));
  lines.push('', 'Spórolási tippek:', ...itinerary.savingTips.map((t) => `• ${t}`));
  lines.push('', `– ${APP_NAME}`);
  return lines.join('\n');
}

/** Opens the native share sheet; dismissal and errors are silent. */
export async function shareText(message: string, title?: string): Promise<void> {
  try {
    await Share.share({ message, title }, { subject: title, dialogTitle: title });
  } catch {
    // The user closed the sheet or no share target exists; nothing to report.
  }
}

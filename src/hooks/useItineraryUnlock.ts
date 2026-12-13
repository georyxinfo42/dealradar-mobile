import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import type { TravelDeal } from '../types/deals';
import type { Itinerary } from '../types/itinerary';
import { unlockItinerary } from '../lib/payments/purchaseService';
import { fetchItinerary } from '../lib/services/dealService';
import { getPurchaseRecords, getUnlockedItinerary } from '../lib/storage/appStorage';
import { useAppData } from '../state/AppDataContext';

/**
 * Purchase → fetch → persist flow for one itinerary, shared by the deal detail
 * view and the itinerary sheet. `unlock` resolves to the itinerary, or null when
 * the user cancelled or the purchase failed (an alert is already shown).
 */
export function useItineraryUnlock(deal: TravelDeal) {
  const { recordUnlock } = useAppData();
  const [busy, setBusy] = useState(false);

  const unlock = useCallback(async (): Promise<Itinerary | null> => {
    setBusy(true);
    try {
      const purchase = await unlockItinerary(deal.id);
      if (purchase.status !== 'success') {
        if (purchase.status === 'error') Alert.alert('A vásárlás nem sikerült', purchase.message);
        return null;
      }

      const stored = await getUnlockedItinerary(deal.id);
      if (stored) return stored;

      // Owned via an earlier receipt whose body was never saved: reuse its transaction id.
      const transactionId =
        purchase.transactionId ??
        (await getPurchaseRecords().catch(() => [])).find((r) => r.dealId === deal.id)?.transactionId;

      const { itinerary } = await fetchItinerary(deal, transactionId);
      try {
        await recordUnlock(deal, itinerary, transactionId);
      } catch {
        Alert.alert('Mentési hiba', 'Az útitervet most megnézheted, de nem sikerült elmenteni a készülékre.');
      }
      return itinerary;
    } catch {
      Alert.alert('Hiba történt', 'Váratlan hiba történt. Próbáld újra egy kicsit később.');
      return null;
    } finally {
      setBusy(false);
    }
  }, [deal, recordUnlock]);

  return { unlock, busy };
}

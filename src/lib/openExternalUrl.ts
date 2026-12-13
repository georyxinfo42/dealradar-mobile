import { Alert, Linking } from 'react-native';
import type { TravelDeal } from '../types/deals';
import { buildDealAffiliateUrl, isSafeExternalUrl, type AffiliateKind } from './affiliate/buildAffiliateUrl';

const showOpenError = () =>
  Alert.alert('Nem sikerült megnyitni', 'Próbáld újra később, vagy keresd meg az ajánlatot a böngésződben.');

/**
 * Opens an external link in the system browser. Only absolute https URLs pass;
 * anything else (other schemes, malformed or tampered values) is refused.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!isSafeExternalUrl(url)) {
    showOpenError();
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    showOpenError();
  }
}

/** Builds the deal's affiliate link of the given kind and opens it. Use this for every booking button. */
export function openAffiliateLink(deal: TravelDeal, kind: AffiliateKind): Promise<void> {
  return openExternalUrl(buildDealAffiliateUrl(deal, kind));
}

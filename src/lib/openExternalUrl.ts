import { Alert, Linking } from 'react-native';

/** Opens a booking link in the system browser, with a Hungarian error alert on failure. */
export async function openExternalUrl(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Nem sikerült megnyitni', 'Próbáld újra később, vagy keresd meg az ajánlatot a böngésződben.');
  }
}

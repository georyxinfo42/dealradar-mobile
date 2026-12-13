import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Heart, Search, Settings } from 'lucide-react-native';
import type { TravelDeal } from './src/types/deals';
import { colors } from './src/lib/theme';
import { initPurchases } from './src/lib/payments/purchaseService';
import { AppDataProvider, useAppData } from './src/state/AppDataContext';
import { TabBar, type TabItem } from './src/components/TabBar';
import { ItineraryModal } from './src/components/ItineraryModal';
import { SearchScreen } from './src/screens/SearchScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type TabKey = 'search' | 'saved' | 'settings';

export default function App() {
  useEffect(initPurchases, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppDataProvider>
        <AppShell />
      </AppDataProvider>
    </SafeAreaProvider>
  );
}

function AppShell() {
  const { savedDeals, unlocked, unlockedIds } = useAppData();
  const [tab, setTab] = useState<TabKey>('search');
  const [itineraryDeal, setItineraryDeal] = useState<TravelDeal | null>(null);

  const openItinerary = useCallback((deal: TravelDeal) => setItineraryDeal(deal), []);
  const closeItinerary = useCallback(() => setItineraryDeal(null), []);

  // Same set the Saved tab lists: unlocked itineraries plus saved deals.
  const savedCount = useMemo(
    () => unlocked.length + savedDeals.filter((s) => !unlockedIds.has(s.deal.id)).length,
    [savedDeals, unlocked.length, unlockedIds],
  );

  const tabs = useMemo<TabItem<TabKey>[]>(
    () => [
      { key: 'search', label: 'Keresés', icon: Search },
      { key: 'saved', label: 'Mentett', icon: Heart, badge: savedCount },
      { key: 'settings', label: 'Beállítások', icon: Settings },
    ],
    [savedCount],
  );

  // All tabs stay mounted so switching keeps search results and scroll position.
  return (
    <View style={styles.root}>
      <View style={[styles.screen, tab !== 'search' && styles.hidden]}>
        <SearchScreen onOpenItinerary={openItinerary} />
      </View>
      <View style={[styles.screen, tab !== 'saved' && styles.hidden]}>
        <SavedScreen onOpenItinerary={openItinerary} />
      </View>
      <View style={[styles.screen, tab !== 'settings' && styles.hidden]}>
        <SettingsScreen />
      </View>

      <TabBar tabs={tabs} active={tab} onChange={setTab} />
      <ItineraryModal deal={itineraryDeal} onClose={closeItinerary} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screen: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
});

import { useCallback, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Heart, Search, Settings } from 'lucide-react-native';
import type { TravelDeal } from './src/types/deals';
import { colors } from './src/lib/theme';
import { buildOnboardingSearch } from './src/lib/onboarding';
import { DEFAULT_TRAVELERS } from './src/lib/travelers';
import { initPurchases } from './src/lib/payments/purchaseService';
import { AppDataProvider, useAppData } from './src/state/AppDataContext';
import { TabBar, type TabItem } from './src/components/TabBar';
import { ItineraryModal } from './src/components/ItineraryModal';
import { DealDetailModal } from './src/components/DealDetailModal';
import { OnboardingModal, type OnboardingResult } from './src/components/OnboardingModal';
import { SearchScreen, type SearchScreenHandle } from './src/screens/SearchScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

// RevenueCat: after `npx expo install react-native-purchases`, uncomment these two
// lines (and add registerPurchasesSdk to the purchaseService import above).
// Without them the app runs in preview mode: unlocks are free, no charge.
//   import Purchases from 'react-native-purchases';
//   registerPurchasesSdk(Purchases);

// Runs at module load, before the first render: every tab mounts at once and
// reads purchaseService.mode while rendering, so init must not wait for an effect.
// Synchronous and never throws.
initPurchases();

type TabKey = 'search' | 'saved' | 'settings';

/** Fallback for the detail → itinerary hand-off where Modal `onDismiss` does not fire (Android). */
const HANDOFF_DELAY_MS = 350;

export default function App() {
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
  const { hydrated, preferences, savedDeals, unlocked, unlockedIds, completeOnboarding } = useAppData();
  const [tab, setTab] = useState<TabKey>('search');
  const [itineraryDeal, setItineraryDeal] = useState<TravelDeal | null>(null);
  const [detail, setDetail] = useState<{ deal: TravelDeal; budgetHuf?: number } | null>(null);
  const [onboardingRequested, setOnboardingRequested] = useState(false);
  const searchScreen = useRef<SearchScreenHandle>(null);

  const openItinerary = useCallback((deal: TravelDeal) => setItineraryDeal(deal), []);
  const closeItinerary = useCallback(() => setItineraryDeal(null), []);

  const openDetail = useCallback((deal: TravelDeal, budgetHuf?: number) => setDetail({ deal, budgetHuf }), []);
  const openDetailFromSaved = useCallback(
    (deal: TravelDeal) => setDetail({ deal, budgetHuf: preferences.lastBudgetHuf }),
    [preferences.lastBudgetHuf],
  );
  const closeDetail = useCallback(() => setDetail(null), []);

  // iOS cannot present a modal while another is still dismissing, so the itinerary
  // opens once the detail sheet is gone (onDismiss on iOS, a short timer elsewhere).
  const handoffDeal = useRef<TravelDeal | null>(null);
  const flushHandoff = useCallback(() => {
    const deal = handoffDeal.current;
    handoffDeal.current = null;
    if (deal) setItineraryDeal(deal);
  }, []);
  const openItineraryFromDetail = useCallback(
    (deal: TravelDeal) => {
      handoffDeal.current = deal;
      setDetail(null);
      if (Platform.OS !== 'ios') setTimeout(flushHandoff, HANDOFF_DELAY_MS);
    },
    [flushHandoff],
  );

  const showOnboarding = hydrated && (!preferences.hasCompletedOnboarding || onboardingRequested);

  const finishOnboarding = useCallback(
    (result: OnboardingResult) => {
      completeOnboarding({
        defaultOrigin: result.origin,
        travelStyle: result.travelStyle,
        lastBudgetHuf: result.budgetHuf,
      });
      setOnboardingRequested(false);
      setTab('search');
      searchScreen.current?.startSearch({
        ...buildOnboardingSearch(result.origin, result.budgetHuf),
        travelers: preferences.lastTravelers ?? DEFAULT_TRAVELERS,
      });
    },
    [completeOnboarding, preferences.lastTravelers],
  );

  const skipOnboarding = useCallback(() => {
    completeOnboarding({});
    setOnboardingRequested(false);
  }, [completeOnboarding]);

  const reopenOnboarding = useCallback(() => setOnboardingRequested(true), []);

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
        <SearchScreen ref={searchScreen} onOpenItinerary={openItinerary} onOpenDetail={openDetail} />
      </View>
      <View style={[styles.screen, tab !== 'saved' && styles.hidden]}>
        <SavedScreen onOpenItinerary={openItinerary} onOpenDetail={openDetailFromSaved} />
      </View>
      <View style={[styles.screen, tab !== 'settings' && styles.hidden]}>
        <SettingsScreen onOpenOnboarding={reopenOnboarding} />
      </View>

      <TabBar tabs={tabs} active={tab} onChange={setTab} />
      <DealDetailModal
        deal={detail?.deal ?? null}
        budgetHuf={detail?.budgetHuf}
        onClose={closeDetail}
        onOpenItinerary={openItineraryFromDetail}
        onDismiss={flushHandoff}
      />
      <ItineraryModal deal={itineraryDeal} onClose={closeItinerary} />
      <OnboardingModal
        visible={showOnboarding}
        initial={{
          origin: preferences.defaultOrigin,
          travelStyle: preferences.travelStyle,
          budgetHuf: preferences.lastBudgetHuf,
        }}
        onComplete={finishOnboarding}
        onSkip={skipOnboarding}
      />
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

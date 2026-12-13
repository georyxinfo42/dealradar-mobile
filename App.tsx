import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { PlaneTakeoff, SlidersHorizontal } from 'lucide-react-native';
import type { DealSearchInput, TravelDeal } from './src/types/deals';
import { mockDealProvider } from './src/lib/providers/mockDealProvider';
import { DURATION_LABELS, ORIGIN_LABELS, REGION_LABELS, formatHuf } from './src/lib/format';
import { sortDeals, type DealSort } from './src/lib/sortDeals';
import { colors, radius, spacing, TOUCH_TARGET } from './src/lib/theme';
import { DEFAULT_SEARCH, SearchForm } from './src/components/SearchForm';
import { SearchSheet } from './src/components/SearchSheet';
import { DealCard } from './src/components/DealCard';
import { SortBar } from './src/components/SortBar';
import { ItineraryModal } from './src/components/ItineraryModal';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <DealFinder />
    </SafeAreaProvider>
  );
}

function DealFinder() {
  const [search, setSearch] = useState<DealSearchInput | null>(null);
  const [deals, setDeals] = useState<TravelDeal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<DealSort>('value');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [itineraryDeal, setItineraryDeal] = useState<TravelDeal | null>(null);
  const requestId = useRef(0);

  const runSearch = useCallback(async (input: DealSearchInput) => {
    const id = ++requestId.current;
    setSearch(input);
    setSheetOpen(false);
    setLoading(true);
    setError(null);
    try {
      const results = await mockDealProvider.searchDeals(input);
      if (id === requestId.current) setDeals(results);
    } catch {
      if (id === requestId.current) {
        setDeals([]);
        setError('Most nem sikerült betölteni az ajánlatokat. Próbáld újra egy kicsit később.');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  const sortedDeals = useMemo(() => sortDeals(deals, sort), [deals, sort]);

  const openItinerary = useCallback((deal: TravelDeal) => setItineraryDeal(deal), []);
  const closeItinerary = useCallback(() => setItineraryDeal(null), []);

  if (!search) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.welcome}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <PlaneTakeoff size={26} color={colors.onPrimary} />
              </View>
              <Text style={styles.heroTitle} accessibilityRole="header">
                Hova jutsz el a keretedből?
              </Text>
              <Text style={styles.heroText}>
                Add meg, mennyit költenél, és megmutatjuk a legjobb ár/érték arányú utakat repjeggyel,
                szállással és költőpénzzel együtt.
              </Text>
            </View>
            <SearchForm initialValue={DEFAULT_SEARCH} onSubmit={runSearch} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  const listHeader = (
    <View style={styles.listHeader}>
      <Pressable
        onPress={() => setSheetOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Keresés módosítása"
        style={({ pressed }) => [styles.summary, pressed && styles.summaryPressed]}
      >
        <View style={styles.summaryText}>
          <Text style={styles.summaryTitle} numberOfLines={1}>
            {formatHuf(search.budgetHuf)} · {ORIGIN_LABELS[search.origin]}
          </Text>
          <Text style={styles.summarySub} numberOfLines={1}>
            {REGION_LABELS[search.region]} · {DURATION_LABELS[search.duration]}
          </Text>
        </View>
        <View style={styles.editBadge}>
          <SlidersHorizontal size={18} color={colors.primary} />
          <Text style={styles.editLabel}>Módosítás</Text>
        </View>
      </Pressable>

      {!loading && sortedDeals.length > 0 ? (
        <>
          <SortBar value={sort} onChange={setSort} />
          <Text style={styles.count}>
            {sortedDeals.length} ajánlat · becsült teljes költség 1 főre
          </Text>
        </>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <FlatList
        data={loading ? [] : sortedDeals}
        keyExtractor={(deal) => deal.id}
        renderItem={({ item }) => <DealCard deal={item} onOpenItinerary={openItinerary} />}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.state}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.stateText}>Ajánlatok keresése…</Text>
            </View>
          ) : (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>{error ? 'Hiba történt' : 'Nincs találat erre a keretre'}</Text>
              <Text style={styles.stateText}>
                {error ?? 'Emeld egy kicsit a keretet, vagy próbálj másik úti célt, időtartamot vagy indulási repteret.'}
              </Text>
              <Pressable
                onPress={() => (error ? runSearch(search) : setSheetOpen(true))}
                accessibilityRole="button"
                style={({ pressed }) => [styles.stateButton, pressed && styles.summaryPressed]}
              >
                <Text style={styles.stateButtonLabel}>{error ? 'Újrapróbálom' : 'Keresés módosítása'}</Text>
              </Pressable>
            </View>
          )
        }
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.listContent}
        contentInsetAdjustmentBehavior="never"
        initialNumToRender={4}
        windowSize={7}
      />

      <SearchSheet
        visible={sheetOpen}
        initialValue={search}
        onClose={() => setSheetOpen(false)}
        onSubmit={runSearch}
      />
      <ItineraryModal deal={itineraryDeal} onClose={closeItinerary} />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  welcome: {
    gap: spacing.xxl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  hero: {
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: colors.ink,
  },
  heroText: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.inkMuted,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
    flexGrow: 1,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TOUCH_TARGET + 16,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  summaryPressed: {
    opacity: 0.85,
  },
  summaryText: {
    flex: 1,
    gap: 2,
  },
  summaryTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
  },
  summarySub: {
    fontSize: 14,
    color: colors.inkMuted,
  },
  editBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  editLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  count: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  separator: {
    height: spacing.lg,
  },
  state: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  stateButton: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  stateButtonLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});

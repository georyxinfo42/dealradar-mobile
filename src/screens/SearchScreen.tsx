import { useCallback, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlaneTakeoff, SlidersHorizontal } from 'lucide-react-native';
import type { DealSearchInput, TravelDeal } from '../types/deals';
import { fetchDeals, type DealFetchResult } from '../lib/services/dealService';
import { REGION_LABELS, formatHuf, formatTripLength } from '../lib/format';
import { DEFAULT_SORT, sortDeals, type DealSort } from '../lib/sortDeals';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { useAppData } from '../state/AppDataContext';
import { DEFAULT_SEARCH, SearchForm } from '../components/SearchForm';
import { SearchSheet } from '../components/SearchSheet';
import { DealCard } from '../components/DealCard';
import { SortBar } from '../components/SortBar';
import { DataSourceBadge } from '../components/DataSourceBadge';

type Source = Pick<DealFetchResult, 'isLive' | 'isCached'>;

interface SearchScreenProps {
  onOpenItinerary: (deal: TravelDeal) => void;
  onOpenDetail: (deal: TravelDeal, budgetHuf?: number) => void;
  ref?: Ref<SearchScreenHandle>;
}

export interface SearchScreenHandle {
  /** Runs a search immediately with the default sort (e.g. the tailored one after onboarding). */
  startSearch: (input: DealSearchInput) => void;
}

export function SearchScreen({ onOpenItinerary, onOpenDetail, ref }: SearchScreenProps) {
  const { hydrated, preferences, savedIds, toggleSaved, setLastBudget } = useAppData();
  const [search, setSearch] = useState<DealSearchInput | null>(null);
  const [deals, setDeals] = useState<TravelDeal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<DealSort>(DEFAULT_SORT);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [source, setSource] = useState<Source | null>(null);
  const requestId = useRef(0);

  const runSearch = useCallback(async (input: DealSearchInput) => {
    const id = ++requestId.current;
    setSearch(input);
    setSheetOpen(false);
    setLoading(true);
    setError(null);
    setLastBudget(input.budgetHuf);
    try {
      const result = await fetchDeals(input);
      if (id === requestId.current) {
        setDeals(result.deals);
        setSource({ isLive: result.isLive, isCached: result.isCached });
      }
    } catch {
      if (id === requestId.current) {
        setDeals([]);
        setSource(null);
        setError('Most nem sikerült betölteni az ajánlatokat. Próbáld újra egy kicsit később.');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [setLastBudget]);

  useImperativeHandle(
    ref,
    () => ({
      startSearch: (input) => {
        setSort(DEFAULT_SORT);
        runSearch(input);
      },
    }),
    [runSearch],
  );

  const searchedBudget = search?.budgetHuf;
  const openDetail = useCallback((deal: TravelDeal) => onOpenDetail(deal, searchedBudget), [onOpenDetail, searchedBudget]);

  const sortedDeals = useMemo(
    () => sortDeals(deals, sort, { travelStyle: preferences.travelStyle }),
    [deals, sort, preferences.travelStyle],
  );
  const withinCount = useMemo(() => sortedDeals.filter((d) => !d.overBudget).length, [sortedDeals]);

  // The welcome form starts from the stored default airport and last budget.
  const initialSearch = useMemo<DealSearchInput>(
    () => ({
      ...DEFAULT_SEARCH,
      origin: preferences.defaultOrigin,
      budgetHuf: preferences.lastBudgetHuf ?? DEFAULT_SEARCH.budgetHuf,
    }),
    [preferences.defaultOrigin, preferences.lastBudgetHuf],
  );

  if (!search) {
    if (!hydrated) {
      return (
        <View style={[styles.root, styles.loading]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      );
    }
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
              <Text style={styles.heroText}>Repjegy + szállás + költés, 1 főre.</Text>
            </View>
            {/* Re-mount when the default airport changes in Settings. */}
            <SearchForm key={preferences.defaultOrigin} initialValue={initialSearch} onSubmit={runSearch} />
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
            {formatHuf(search.budgetHuf)}
          </Text>
          <Text style={styles.summarySub} numberOfLines={1}>
            {search.origin} · {REGION_LABELS[search.region]} · {formatTripLength(search)}
          </Text>
        </View>
        <View style={styles.editBadge}>
          <SlidersHorizontal size={20} color={colors.primary} />
        </View>
      </Pressable>

      {!loading && sortedDeals.length > 0 ? (
        <>
          <SortBar value={sort} onChange={setSort} />
          <View style={styles.countRow}>
            <Text style={styles.count}>
              {withinCount} kereten belül
              {withinCount < sortedDeals.length ? ` · ${sortedDeals.length - withinCount} felette` : ''}
            </Text>
            {source ? <DataSourceBadge isLive={source.isLive} isCached={source.isCached} compact /> : null}
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <FlatList
        data={loading ? [] : sortedDeals}
        keyExtractor={(deal) => deal.id}
        renderItem={({ item, index }) => (
          <>
            {item.overBudget && !sortedDeals[index - 1]?.overBudget ? (
              <View style={styles.sectionHeader} accessibilityRole="header">
                <Text style={styles.sectionTitle}>Legközelebbi ajánlatok</Text>
                <Text style={styles.sectionBadge}>Keret felett</Text>
              </View>
            ) : null}
            <DealCard
              deal={item}
              onOpenItinerary={onOpenItinerary}
              onOpenDetail={openDetail}
              saved={savedIds.has(item.id)}
              onToggleSave={toggleSaved}
              budgetHuf={search.budgetHuf}
            />
          </>
        )}
        extraData={savedIds}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          loading ? (
            <View style={styles.state}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.stateText}>Ajánlatok keresése…</Text>
            </View>
          ) : (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>{error ? 'Hiba történt' : 'Nincs találat'}</Text>
              <Text style={styles.stateText}>{error ?? 'Próbálj másik célt vagy hosszt.'}</Text>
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
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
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
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  summarySub: {
    fontSize: 14,
    color: colors.inkMuted,
  },
  editBadge: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  count: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  separator: {
    height: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
  },
  sectionBadge: {
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.warningSoft,
    color: colors.warning,
    fontSize: 12,
    fontWeight: '700',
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

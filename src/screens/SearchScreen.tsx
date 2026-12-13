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
import { MapPinned, PlaneTakeoff, SlidersHorizontal, X } from 'lucide-react-native';
import type { DealSearchInput, TravelDeal } from '../types/deals';
import { fetchDeals, type DealFetchResult } from '../lib/services/dealService';
import { formatDestinationFilter, formatHuf, formatTripLength } from '../lib/format';
import { countryFlag } from '../lib/data/destinationGeo';
import { DEFAULT_TRAVELERS, formatTravelers, resolveTravelers } from '../lib/travelers';
import { normalizeCountries } from '../lib/validation/dealSearch';
import { DEFAULT_SORT, sortDeals, type DealSort } from '../lib/sortDeals';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { useAppData } from '../state/AppDataContext';
import { DEFAULT_SEARCH, SearchForm } from '../components/SearchForm';
import { SearchSheet } from '../components/SearchSheet';
import { DealCard } from '../components/DealCard';
import { SortBar } from '../components/SortBar';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { CountryPickerModal } from '../components/CountryPickerModal';

type Source = Pick<DealFetchResult, 'isLive' | 'updatedAt'>;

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
  const { hydrated, preferences, savedIds, toggleSaved, rememberSearch } = useAppData();
  const [search, setSearch] = useState<DealSearchInput | null>(null);
  const [deals, setDeals] = useState<TravelDeal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<DealSort>(DEFAULT_SORT);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [source, setSource] = useState<Source | null>(null);
  const requestId = useRef(0);

  const runSearch = useCallback(async (input: DealSearchInput) => {
    const id = ++requestId.current;
    setSearch(input);
    setSheetOpen(false);
    setPickerOpen(false);
    setLoading(true);
    setError(null);
    rememberSearch(input.budgetHuf, resolveTravelers(input));
    try {
      const result = await fetchDeals(input);
      if (id === requestId.current) {
        setDeals(result.deals);
        setSource({ isLive: result.isLive, updatedAt: result.updatedAt });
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
  }, [rememberSearch]);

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
      travelers: preferences.lastTravelers ?? DEFAULT_TRAVELERS,
    }),
    [preferences.defaultOrigin, preferences.lastBudgetHuf, preferences.lastTravelers],
  );

  /** Re-runs the current search with a new country selection (empty = back to the region filter). */
  const searchCountries = useCallback(
    (picked: readonly string[]) => {
      if (!search) return;
      const countries = normalizeCountries(picked);
      // Nothing picked and nothing was: no need to search again.
      if (!countries && !search.countries?.length) {
        setPickerOpen(false);
        return;
      }
      runSearch(countries ? { ...search, region: 'anywhere', countries } : { ...search, countries: undefined });
    },
    [runSearch, search],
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
              <Text style={styles.heroText}>Repjegy + szállás + költés, fejenként számolva.</Text>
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
            <Text style={styles.summaryUnit}> / fő</Text>
          </Text>
          <Text style={styles.summarySub} numberOfLines={1}>
            {search.origin} · {formatDestinationFilter(search)} · {formatTripLength(search)} ·{' '}
            {formatTravelers(resolveTravelers(search))}
          </Text>
        </View>
        <View style={styles.editBadge}>
          <SlidersHorizontal size={20} color={colors.primary} />
        </View>
      </Pressable>

      <CountryBar
        countries={search.countries ?? []}
        onOpenMap={() => setPickerOpen(true)}
        onChange={searchCountries}
      />

      {!loading && sortedDeals.length > 0 ? (
        <>
          <SortBar value={sort} onChange={setSort} />
          <View style={styles.countRow}>
            <Text style={styles.count}>
              {withinCount} kereten belül
              {withinCount < sortedDeals.length ? ` · ${sortedDeals.length - withinCount} felette` : ''}
            </Text>
            {source ? <DataSourceBadge isLive={source.isLive} updatedAt={source.updatedAt} compact /> : null}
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
      <CountryPickerModal
        visible={pickerOpen}
        initialSelection={search.countries}
        origin={search.origin}
        onClose={() => setPickerOpen(false)}
        onApply={searchCountries}
      />
    </SafeAreaView>
  );
}

/** Active country filter at a glance: remove one, clear all, or reopen the map. */
function CountryBar({
  countries,
  onOpenMap,
  onChange,
}: {
  countries: readonly string[];
  onOpenMap: () => void;
  onChange: (countries: string[]) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.countryBar}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable
        onPress={onOpenMap}
        accessibilityRole="button"
        accessibilityLabel={countries.length > 0 ? 'Országok módosítása a térképen' : 'Ország választása térképen'}
        style={({ pressed }) => [styles.mapPill, pressed && styles.summaryPressed]}
      >
        <MapPinned size={16} color={colors.onPrimary} />
        <Text style={styles.mapPillLabel}>{countries.length > 0 ? 'Térkép' : 'Ország választása térképen'}</Text>
      </Pressable>
      {countries.map((name) => (
        <Pressable
          key={name}
          onPress={() => onChange(countries.filter((c) => c !== name))}
          accessibilityRole="button"
          accessibilityLabel={`${name} eltávolítása a szűrőből`}
          style={({ pressed }) => [styles.countryPill, pressed && styles.summaryPressed]}
        >
          <Text style={styles.countryPillLabel} numberOfLines={1}>
            {countryFlag(name)} {name}
          </Text>
          <X size={14} color={colors.primary} strokeWidth={2.6} />
        </Pressable>
      ))}
      {countries.length > 1 ? (
        <Pressable
          onPress={() => onChange([])}
          accessibilityRole="button"
          style={({ pressed }) => [styles.clearPill, pressed && styles.summaryPressed]}
        >
          <Text style={styles.clearPillLabel}>Mind törlése</Text>
        </Pressable>
      ) : null}
    </ScrollView>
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
  summaryUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  countryBar: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  mapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  mapPillLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  countryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 36,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  countryPillLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  clearPill: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  clearPillLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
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

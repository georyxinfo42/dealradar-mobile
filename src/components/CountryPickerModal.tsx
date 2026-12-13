import { useCallback, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Check, Search, X } from 'lucide-react-native';
import type { AirportCode, Region } from '../types/deals';
import { DESTINATION_COUNTRIES, getDestinationCountry, type DestinationCountry } from '../lib/data/destinationGeo';
import { REGION_LABELS } from '../lib/format';
import { normalizeCountries } from '../lib/validation/dealSearch';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { Chip } from './Chip';
import { DestinationMap } from './DestinationMap';

const FOCUS_OPTIONS: Region[] = ['anywhere', 'europe', 'middle_east', 'asia'];
const FOCUS_LABELS: Record<Region, string> = { ...REGION_LABELS, anywhere: 'Mind' };

interface CountryPickerModalProps {
  visible: boolean;
  /** Countries already picked; the picker starts from these each time it opens. */
  initialSelection?: readonly string[];
  /** Home airport, drawn on the map as the start of the flight arcs. */
  origin: AirportCode;
  onClose: () => void;
  /** Called with the picked countries (empty = no country filter). */
  onApply: (countries: string[]) => void;
}

/** Visual destination picker: a tappable map plus an accessible country grid. */
export function CountryPickerModal({ visible, initialSelection, origin, onClose, onApply }: CountryPickerModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      allowSwipeDismissal
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        {/* Mounted only while open, so every opening starts from the current selection. */}
        {visible ? (
          <PickerContent initialSelection={initialSelection} origin={origin} onClose={onClose} onApply={onApply} />
        ) : null}
      </SafeAreaProvider>
    </Modal>
  );
}

/** The region whose countries are all picked, so the map opens zoomed to them. */
function initialFocus(selection: readonly string[]): Region {
  const regions = new Set(selection.map((name) => getDestinationCountry(name)?.region));
  const [only] = [...regions];
  return regions.size === 1 && only ? only : 'anywhere';
}

function PickerContent({ initialSelection = [], origin, onClose, onApply }: Omit<CountryPickerModalProps, 'visible'>) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(initialSelection));
  const [focus, setFocus] = useState<Region>(() => initialFocus(initialSelection));

  const toggle = useCallback((name: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);

  const visibleCountries = useMemo(
    () => DESTINATION_COUNTRIES.filter((c) => focus === 'anywhere' || c.region === focus),
    [focus],
  );
  const picked = useMemo(() => normalizeCountries([...selected]) ?? [], [selected]);
  const hubCount = picked.reduce((sum, name) => sum + (getDestinationCountry(name)?.hubs.length ?? 0), 0);

  return (
    <SafeAreaView style={styles.root} edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            Hova mennél?
          </Text>
          <Text style={styles.subtitle}>Koppints az országokra a térképen vagy a listában.</Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Bezárás"
          style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} stickyHeaderIndices={[0]}>
        <View style={styles.mapBlock}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.focusRow}>
            {FOCUS_OPTIONS.map((key) => (
              <Chip key={key} label={FOCUS_LABELS[key]} selected={focus === key} onPress={() => setFocus(key)} />
            ))}
          </ScrollView>
          <DestinationMap
            countries={DESTINATION_COUNTRIES}
            focus={focus}
            selected={selected}
            origin={origin}
            onToggle={toggle}
          />
        </View>

        <Text style={styles.sectionLabel}>
          {focus === 'anywhere' ? 'Minden ország' : FOCUS_LABELS[focus]} · {visibleCountries.length}
        </Text>
        <View style={styles.grid}>
          {visibleCountries.map((country) => (
            <CountryTile
              key={country.name}
              country={country}
              selected={selected.has(country.name)}
              onPress={() => toggle(country.name)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {picked.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgeRow}>
            {picked.map((name) => (
              <Pressable
                key={name}
                onPress={() => toggle(name)}
                accessibilityRole="button"
                accessibilityLabel={`${name} eltávolítása`}
                hitSlop={4}
                style={({ pressed }) => [styles.badge, pressed && styles.pressed]}
              >
                <Text style={styles.badgeText} numberOfLines={1}>
                  {getDestinationCountry(name)?.flag} {name}
                </Text>
                <X size={14} color={colors.primary} strokeWidth={2.6} />
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <Text style={styles.footerHint}>Jelölj ki egy vagy több országot.</Text>
        )}

        <View style={styles.actions}>
          <Pressable
            onPress={() => setSelected(new Set())}
            disabled={picked.length === 0}
            accessibilityRole="button"
            accessibilityState={{ disabled: picked.length === 0 }}
            style={({ pressed }) => [
              styles.secondary,
              pressed && styles.pressed,
              picked.length === 0 && styles.disabled,
            ]}
          >
            <Text style={styles.secondaryLabel}>Törlés</Text>
          </Pressable>
          <Pressable
            onPress={() => onApply(picked)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}
          >
            <Search size={18} color={colors.onPrimary} strokeWidth={2.4} />
            <Text style={styles.primaryLabel} numberOfLines={1}>
              {picked.length > 0
                ? `Ajánlatok: ${hubCount} úti cél`
                : initialSelection.length > 0
                  ? 'Országszűrő nélkül'
                  : 'Kész'}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function CountryTile({ country, selected, onPress }: { country: DestinationCountry; selected: boolean; onPress: () => void }) {
  const cities = country.hubs.map((hub) => hub.city).join(', ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${country.name}: ${cities}`}
      style={({ pressed }) => [styles.tile, selected && styles.tileSelected, pressed && styles.pressed]}
    >
      <Text style={styles.flag}>{country.flag}</Text>
      <View style={styles.tileText}>
        <Text style={[styles.tileName, selected && styles.tileNameSelected]} numberOfLines={1}>
          {country.name}
        </Text>
        <Text style={styles.tileCities} numberOfLines={1}>
          {cities}
        </Text>
      </View>
      {selected ? (
        <View style={styles.check}>
          <Check size={13} color={colors.onPrimary} strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  subtitle: {
    fontSize: 14,
    color: colors.inkMuted,
  },
  close: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  closePressed: {
    backgroundColor: colors.surfaceMuted,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  // Sticky: the map stays in view while the country list scrolls under it.
  mapBlock: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  focusRow: {
    gap: spacing.sm,
  },
  sectionLabel: {
    paddingHorizontal: spacing.lg,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.inkMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: TOUCH_TARGET + 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  flag: {
    fontSize: 24,
  },
  tileText: {
    flex: 1,
    gap: 1,
  },
  tileName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  tileNameSelected: {
    color: colors.primary,
  },
  tileCities: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  check: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  footer: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  footerHint: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  badgeRow: {
    gap: spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 34,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  secondary: {
    minHeight: TOUCH_TARGET + 8,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  secondaryLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  primary: {
    flex: 1,
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  primaryPressed: {
    backgroundColor: colors.primaryPressed,
  },
  primaryLabel: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '800',
    color: colors.onPrimary,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
});

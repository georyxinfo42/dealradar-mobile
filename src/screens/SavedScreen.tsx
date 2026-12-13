import { memo, useMemo } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookOpenCheck, Heart, Map as MapIcon, Trash2 } from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import { ORIGIN_LABELS, formatHuf } from '../lib/format';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { useAppData } from '../state/AppDataContext';

interface SavedScreenProps {
  onOpenItinerary: (deal: TravelDeal) => void;
  onOpenDetail: (deal: TravelDeal) => void;
}

interface Row {
  deal: TravelDeal;
  unlocked: boolean;
}

export function SavedScreen({ onOpenItinerary, onOpenDetail }: SavedScreenProps) {
  const { savedDeals, unlocked, unlockedIds, removeSaved } = useAppData();

  // Unlocked itineraries are always kept; saved deals without one can be removed.
  const sections = useMemo(() => {
    const unlockedRows: Row[] = unlocked.map((entry) => ({ deal: entry.deal, unlocked: true }));
    const savedRows: Row[] = savedDeals
      .filter((s) => !unlockedIds.has(s.deal.id))
      .map((s) => ({ deal: s.deal, unlocked: false }));
    return [
      { key: 'unlocked', title: 'Feloldott útitervek', data: unlockedRows },
      { key: 'saved', title: 'Mentett ajánlatok', data: savedRows },
    ].filter((section) => section.data.length > 0);
  }, [savedDeals, unlocked, unlockedIds]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <SectionList
        sections={sections}
        keyExtractor={(row) => row.deal.id}
        renderItem={({ item }) => (
          <SavedRow
            deal={item.deal}
            unlocked={item.unlocked}
            onOpen={onOpenItinerary}
            onOpenDetail={onOpenDetail}
            onRemove={removeSaved}
          />
        )}
        renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
        ListHeaderComponent={
          <Text style={styles.title} accessibilityRole="header">
            Mentett utak
          </Text>
        }
        ListEmptyComponent={<EmptyState />}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
      />
    </SafeAreaView>
  );
}

function EmptyState() {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Heart size={26} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>Még nincs mentett utad</Text>
      <Text style={styles.emptyText}>
        Koppints a szívre egy ajánlaton, és itt megtalálod – internet nélkül is. A feloldott útitervek is ide
        kerülnek.
      </Text>
    </View>
  );
}

interface SavedRowProps {
  deal: TravelDeal;
  unlocked: boolean;
  onOpen: (deal: TravelDeal) => void;
  onOpenDetail: (deal: TravelDeal) => void;
  onRemove: (dealId: string) => void;
}

const SavedRow = memo(function SavedRow({ deal, unlocked, onOpen, onOpenDetail, onRemove }: SavedRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onOpenDetail(deal)}
        accessibilityRole="button"
        accessibilityHint="Megnyitja a részleteket"
        style={({ pressed }) => [styles.rowText, pressed && styles.pressed]}
      >
        <Text style={styles.city} numberOfLines={1}>
          {deal.destinationCity}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {deal.durationNights} éj · {ORIGIN_LABELS[deal.origin]} indulással · kb. {formatHuf(deal.totalEstimatedHuf)}
        </Text>
        {unlocked ? (
          <View style={styles.unlockedBadge}>
            <BookOpenCheck size={13} color={colors.primary} />
            <Text style={styles.unlockedText}>Útiterv feloldva</Text>
          </View>
        ) : null}
      </Pressable>

      <Pressable
        onPress={() => onOpen(deal)}
        accessibilityRole="button"
        accessibilityLabel={`${deal.destinationCity} útiterv megnyitása`}
        style={({ pressed }) => [styles.action, styles.actionPrimary, pressed && styles.pressed]}
      >
        <MapIcon size={18} color={colors.primary} />
        <Text style={styles.actionLabel}>Útiterv</Text>
      </Pressable>

      {unlocked ? null : (
        <Pressable
          onPress={() => onRemove(deal.id)}
          accessibilityRole="button"
          accessibilityLabel={`${deal.destinationCity} eltávolítása a mentettek közül`}
          style={({ pressed }) => [styles.action, styles.iconOnly, pressed && styles.pressed]}
        >
          <Trash2 size={19} color={colors.inkMuted} />
        </Pressable>
      )}
    </View>
  );
});

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.inkMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    paddingLeft: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  city: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  meta: {
    fontSize: 13,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  unlockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
  },
  unlockedText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  action: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
  },
  actionPrimary: {
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primarySoft,
  },
  iconOnly: {
    borderRadius: radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  separator: {
    height: spacing.sm,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl * 2,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});

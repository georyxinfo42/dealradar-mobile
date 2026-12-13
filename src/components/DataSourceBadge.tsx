import { StyleSheet, Text, View } from 'react-native';
import { formatUpdatedAt } from '../lib/format';
import { colors, radius, spacing } from '../lib/theme';

interface DataSourceBadgeProps {
  isLive: boolean;
  /** When the live prices were fetched (ISO 8601); shown as "frissítve 14:05". */
  updatedAt?: string;
  /** Replaces the default live label (e.g. on the settings screen, where no search ran). */
  liveLabel?: string;
  compact?: boolean;
}

/** Small status pill: live prices with their update time, or curated estimates. */
export function DataSourceBadge({ isLive, updatedAt, liveLabel, compact }: DataSourceBadgeProps) {
  const updated = updatedAt ? formatUpdatedAt(updatedAt) : null;
  const label = !isLive
    ? 'Becsült árak'
    : (liveLabel ?? (updated ? `Élő ár • frissítve ${updated}` : 'Élő ár • frissítve'));
  const dot = isLive ? colors.primary : colors.warning;

  return (
    <View
      style={[styles.badge, { backgroundColor: isLive ? colors.primarySoft : colors.warningSoft }, compact && styles.compact]}
      accessible
      accessibilityLabel={`Adatforrás: ${label}`}
    >
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.label, { color: isLive ? colors.primary : colors.warning }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  compact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});

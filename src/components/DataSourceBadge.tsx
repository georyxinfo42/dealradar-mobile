import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../lib/theme';

interface DataSourceBadgeProps {
  isLive: boolean;
  isCached?: boolean;
  compact?: boolean;
}

/** Small status pill: live prices, cached live prices, or estimated demo data. */
export function DataSourceBadge({ isLive, isCached, compact }: DataSourceBadgeProps) {
  const label = !isLive ? 'Becsült árak' : isCached ? 'Élő árak · tárolt' : 'Élő árak';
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

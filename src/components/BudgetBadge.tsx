import { StyleSheet, Text } from 'react-native';
import { formatNumber } from '../lib/format';
import { colors, radius, spacing } from '../lib/theme';

interface BudgetBadgeProps {
  total: number;
  budgetHuf?: number;
  overBudget?: boolean;
}

/** "-12 000 Ft kereten belül" / "+8 000 Ft keret felett" pill. */
export function BudgetBadge({ total, budgetHuf, overBudget }: BudgetBadgeProps) {
  if (!budgetHuf) {
    return overBudget ? <Text style={[styles.badge, styles.over]}>Keret felett</Text> : null;
  }
  const diff = budgetHuf - total;
  const within = diff >= 0;
  const label =
    diff === 0
      ? 'Pont a keret'
      : within
        ? `-${formatNumber(diff)} Ft kereten belül`
        : `+${formatNumber(-diff)} Ft keret felett`;
  return (
    <Text style={[styles.badge, within ? styles.within : styles.over]} numberOfLines={1}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  within: {
    backgroundColor: colors.successSoft,
    color: colors.success,
  },
  over: {
    backgroundColor: colors.warningSoft,
    color: colors.warning,
  },
});

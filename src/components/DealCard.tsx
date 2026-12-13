import { memo, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BedDouble,
  CalendarDays,
  ExternalLink,
  Info,
  Plane,
  Sparkles,
  TriangleAlert,
  Wallet,
  type LucideProps,
} from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import { formatHuf } from '../lib/format';
import { buildAffiliateUrl } from '../lib/affiliate/buildAffiliateUrl';
import { openExternalUrl } from '../lib/openExternalUrl';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';

interface DealCardProps {
  deal: TravelDeal;
  onOpenItinerary: (deal: TravelDeal) => void;
}

function DealCardBase({ deal, onOpenItinerary }: DealCardProps) {
  const perNight = Math.round(deal.totalEstimatedHuf / deal.durationNights);

  const openStay = () =>
    openExternalUrl(
      buildAffiliateUrl({
        kind: 'stay',
        destinationCity: deal.destinationCity,
        destinationCountry: deal.destinationCountry,
        durationNights: deal.durationNights,
      }),
    );

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.city} accessibilityRole="header" numberOfLines={1}>
            {deal.destinationCity}
          </Text>
          <Text style={styles.country} numberOfLines={1}>
            {deal.destinationCountry} · {deal.airportCode}
          </Text>
        </View>
        <View style={styles.nightsPill}>
          <CalendarDays size={14} color={colors.primary} />
          <Text style={styles.nightsText}>{deal.durationNights} éj</Text>
        </View>
      </View>

      {deal.overBudget ? (
        <View style={styles.warning}>
          <TriangleAlert size={16} color={colors.warning} />
          <Text style={styles.warningText}>Kicsit a kereten felül, de megérheti.</Text>
        </View>
      ) : null}

      <View style={styles.priceRow}>
        <Text style={styles.price} accessibilityLabel={`Összesen kb. ${formatHuf(deal.totalEstimatedHuf)}`}>
          kb. {formatHuf(deal.totalEstimatedHuf)}
        </Text>
        <Text style={styles.perNight}>{formatHuf(perNight)} / éj</Text>
      </View>

      <View style={styles.breakdown}>
        <CostItem icon={Plane} label="Repjegy" value={deal.flightPriceHuf} />
        <CostItem icon={BedDouble} label="Szállás" value={deal.stayTotalHuf} />
        <CostItem icon={Wallet} label="Költőpénz" value={deal.dailySpendTotalHuf} />
      </View>

      <View style={styles.highlight}>
        <Sparkles size={16} color={colors.accent} />
        <Text style={styles.highlightText}>{deal.aiHighlightHu}</Text>
      </View>

      {deal.transferNote ? (
        <View style={styles.note}>
          <Info size={14} color={colors.inkMuted} />
          <Text style={styles.noteText}>{deal.transferNote}</Text>
        </View>
      ) : null}

      {deal.tags.length > 0 ? (
        <View style={styles.tags}>
          {deal.tags.map((tag) => (
            <Text key={tag} style={styles.tag}>
              {tag}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <ActionButton label="Repjegy" variant="primary" onPress={() => openExternalUrl(deal.bookingUrl)} external />
        <ActionButton label="Szállás" variant="secondary" onPress={openStay} external />
      </View>
      <ActionButton label="Napról napra útiterv" variant="ghost" onPress={() => onOpenItinerary(deal)} />
    </View>
  );
}

export const DealCard = memo(DealCardBase);

function CostItem({ icon: Icon, label, value }: { icon: ComponentType<LucideProps>; label: string; value: number }) {
  return (
    <View style={styles.costItem} accessible accessibilityLabel={`${label}: ${formatHuf(value)}`}>
      <Icon size={16} color={colors.inkMuted} />
      <Text style={styles.costLabel}>{label}</Text>
      <Text style={styles.costValue}>{formatHuf(value)}</Text>
    </View>
  );
}

interface ActionButtonProps {
  label: string;
  variant: 'primary' | 'secondary' | 'ghost';
  onPress: () => void;
  external?: boolean;
}

function ActionButton({ label, variant, onPress, external }: ActionButtonProps) {
  const textColor = variant === 'primary' ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityHint={external ? 'Megnyitja a böngészőben' : undefined}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.buttonLabel, { color: textColor }]}>{label}</Text>
      {external ? <ExternalLink size={16} color={textColor} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
  },
  city: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
  },
  country: {
    marginTop: 2,
    fontSize: 14,
    color: colors.inkMuted,
  },
  nightsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: '#E2EFEE',
  },
  nightsText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.warningSoft,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.warning,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  price: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  perNight: {
    fontSize: 14,
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  breakdown: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  costItem: {
    flex: 1,
    gap: 2,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
  },
  costLabel: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  costValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  highlight: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  highlightText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  tag: {
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    fontSize: 12,
    fontWeight: '600',
    color: '#8A3A17',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  button: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
  },
  buttonSecondary: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  buttonGhost: {
    flex: 0,
    backgroundColor: '#E2EFEE',
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
});

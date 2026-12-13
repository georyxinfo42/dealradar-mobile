import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowUpRight, Bus, CalendarDays, Heart, Plane, Share2, Sparkles, Users } from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import { ITINERARY_PRICE_HUF } from '../types/itinerary';
import { formatHuf, formatNumber, formatStops, formatTripDates } from '../lib/format';
import { getOriginTransferCostHuf } from '../lib/data/cityCostEstimates';
import { openAffiliateLink } from '../lib/openExternalUrl';
import { groupTotalHuf, resolveTravelers } from '../lib/travelers';
import { buildDealShareMessage, shareText } from '../lib/share/shareText';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { BudgetBadge } from './BudgetBadge';

interface DealCardProps {
  deal: TravelDeal;
  onOpenItinerary: (deal: TravelDeal) => void;
  /** Tapping the card body opens the detail view. */
  onOpenDetail: (deal: TravelDeal) => void;
  saved: boolean;
  onToggleSave: (deal: TravelDeal) => void;
  /** The searched budget, for the budget delta pill and the share text. */
  budgetHuf?: number;
}

function DealCardBase({ deal, onOpenItinerary, onOpenDetail, saved, onToggleSave, budgetHuf }: DealCardProps) {
  const transferHuf = getOriginTransferCostHuf(deal.origin);
  const travelers = resolveTravelers(deal);

  const openFlight = () => openAffiliateLink(deal, 'flight');
  const openStay = () => openAffiliateLink(deal, 'stay');
  const share = () =>
    shareText(buildDealShareMessage(deal, budgetHuf), `${deal.destinationCity} – ${deal.durationNights} éjszaka`);
  const tripDates = formatTripDates(deal.departDate, deal.returnDate);

  return (
    <Pressable
      onPress={() => onOpenDetail(deal)}
      accessibilityHint="Megnyitja a részleteket"
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {/* Destination + nights */}
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.city} accessibilityRole="header" numberOfLines={1}>
            {deal.destinationCity}
          </Text>
          <Text style={styles.country} numberOfLines={1}>
            {deal.destinationCountry} · {deal.airportCode}
          </Text>
        </View>
        <View style={styles.nightsBadge}>
          <Text style={styles.nightsValue}>{deal.durationNights}</Text>
          <Text style={styles.nightsUnit}>éj</Text>
        </View>
      </View>

      {/* Exact dates (live fares), airline, stops, transfer */}
      <View style={styles.metaRow}>
        {tripDates ? <Pill icon={<CalendarDays size={13} color={colors.inkMuted} />} label={tripDates} /> : null}
        {deal.airlineName ? (
          <Pill icon={<Plane size={13} color={colors.inkMuted} />} label={deal.airlineName} />
        ) : null}
        {deal.stopsCount !== undefined ? (
          <Pill
            label={deal.stopsCount > 0 && deal.viaAirport ? `${formatStops(deal.stopsCount)} · ${deal.viaAirport}` : formatStops(deal.stopsCount)}
            tone={deal.stopsCount === 0 ? 'success' : 'neutral'}
          />
        ) : null}
        {transferHuf > 0 ? (
          <Pill
            icon={<Bus size={13} color={colors.inkMuted} />}
            label={`+${formatNumber(transferHuf)} Ft`}
            accessibilityLabel={deal.transferNote ?? `Transzfer Budapestről kb. ${formatHuf(transferHuf)}`}
          />
        ) : null}
      </View>

      {/* Price hero */}
      <View style={styles.priceRow}>
        <Text style={styles.price} accessibilityLabel={`Kb. ${formatHuf(deal.totalEstimatedHuf)} fejenként`}>
          {formatHuf(deal.totalEstimatedHuf)}
          <Text style={styles.priceUnit}> / fő</Text>
        </Text>
        <BudgetBadge total={deal.totalEstimatedHuf} budgetHuf={budgetHuf} overBudget={deal.overBudget} />
      </View>
      {travelers > 1 ? (
        <View style={styles.groupRow} accessible accessibilityLabel={`Összesen ${travelers} főre kb. ${formatHuf(groupTotalHuf(deal))}`}>
          <Users size={14} color={colors.primary} />
          <Text style={styles.groupText}>
            Összesen {travelers} főre: <Text style={styles.groupValue}>{formatHuf(groupTotalHuf(deal))}</Text>
          </Text>
        </View>
      ) : null}

      <CostBreakdown flight={deal.flightPriceHuf} stay={deal.stayTotalHuf} local={deal.dailySpendTotalHuf} />

      <View style={styles.insight}>
        <Sparkles size={14} color={colors.primary} />
        <Text style={styles.insightText} numberOfLines={2}>
          {deal.aiHighlightHu}
        </Text>
      </View>

      {/* Booking */}
      <View style={styles.actions}>
        <ActionButton label="Repjegy" variant="primary" onPress={openFlight} />
        <ActionButton label="Szállás" variant="secondary" onPress={openStay} />
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={() => onOpenItinerary(deal)}
          accessibilityRole="button"
          accessibilityLabel={`Napról napra útiterv, ${formatHuf(ITINERARY_PRICE_HUF)}`}
          style={({ pressed }) => [styles.itinerary, pressed && styles.pressed]}
        >
          <Text style={styles.itineraryLabel}>Útiterv • {formatHuf(ITINERARY_PRICE_HUF)}</Text>
        </Pressable>
        <View style={styles.iconActions}>
          <IconButton
            label={saved ? 'Eltávolítás a mentettek közül' : 'Mentés'}
            selected={saved}
            onPress={() => onToggleSave(deal)}
          >
            <Heart size={20} color={saved ? colors.accent : colors.inkMuted} fill={saved ? colors.accent : 'transparent'} />
          </IconButton>
          <IconButton label="Megosztás" onPress={share}>
            <Share2 size={19} color={colors.inkMuted} />
          </IconButton>
        </View>
      </View>
    </Pressable>
  );
}

export const DealCard = memo(DealCardBase);

const COST_PARTS = [
  { key: 'flight', label: 'Repjegy', color: colors.costFlight },
  { key: 'stay', label: 'Szállás', color: colors.costStay },
  { key: 'local', label: 'Helyi költés', color: colors.costLocal },
] as const;

function CostBreakdown(values: { flight: number; stay: number; local: number }) {
  const total = Math.max(1, values.flight + values.stay + values.local);
  return (
    <View style={styles.breakdown}>
      <View style={styles.bar} accessible={false}>
        {COST_PARTS.map((part) => (
          <View key={part.key} style={{ flex: values[part.key] / total, backgroundColor: part.color }} />
        ))}
      </View>
      <View style={styles.legend}>
        {COST_PARTS.map((part) => (
          <View
            key={part.key}
            style={styles.legendItem}
            accessible
            accessibilityLabel={`${part.label}: ${formatHuf(values[part.key])}`}
          >
            <View style={styles.legendLabelRow}>
              <View style={[styles.dot, { backgroundColor: part.color }]} />
              <Text style={styles.legendLabel} numberOfLines={1}>
                {part.label}
              </Text>
            </View>
            <Text style={styles.legendValue} numberOfLines={1}>
              {formatHuf(values[part.key])}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Pill({
  icon,
  label,
  tone = 'neutral',
  accessibilityLabel,
}: {
  icon?: ReactNode;
  label: string;
  tone?: 'neutral' | 'success';
  accessibilityLabel?: string;
}) {
  return (
    <View
      style={[styles.pill, tone === 'success' && styles.pillSuccess]}
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon}
      <Text style={[styles.pillText, tone === 'success' && styles.pillTextSuccess]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function IconButton({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => [styles.iconButton, selected && styles.iconButtonSelected, pressed && styles.iconButtonPressed]}
    >
      {children}
    </Pressable>
  );
}

function ActionButton({ label, variant, onPress }: { label: string; variant: 'primary' | 'secondary'; onPress: () => void }) {
  const textColor = variant === 'primary' ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityHint="Megnyitja a böngészőben"
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.buttonPrimary : styles.buttonSecondary,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonLabel, { color: textColor }]}>{label}</Text>
      <ArrowUpRight size={17} color={textColor} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    shadowColor: '#0E1525',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.96,
    transform: [{ scale: 0.995 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  city: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.ink,
  },
  country: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  nightsBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  nightsValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  nightsUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: -spacing.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  pillSuccess: {
    backgroundColor: colors.successSoft,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  pillTextSuccess: {
    color: colors.success,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  price: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  priceUnit: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0,
    color: colors.inkMuted,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: -spacing.sm,
  },
  groupText: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  groupValue: {
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  breakdown: {
    gap: spacing.sm,
  },
  bar: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  legendItem: {
    flex: 1,
    gap: 1,
  },
  legendLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendLabel: {
    flexShrink: 1,
    fontSize: 11,
    color: colors.inkMuted,
  },
  legendValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  insight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
  },
  insightText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
    minHeight: TOUCH_TARGET + 4,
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
    backgroundColor: colors.primarySoft,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: -spacing.xs,
  },
  itinerary: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingRight: spacing.sm,
  },
  itineraryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  iconActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginRight: -spacing.sm,
  },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  iconButtonSelected: {
    backgroundColor: colors.accentSoft,
  },
  iconButtonPressed: {
    backgroundColor: colors.surfaceMuted,
  },
});

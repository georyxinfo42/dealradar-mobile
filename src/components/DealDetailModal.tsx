import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowUpRight,
  BedDouble,
  Bus,
  CalendarDays,
  CircleCheck,
  CreditCard,
  Heart,
  LockKeyhole,
  Plane,
  Share2,
  ShieldCheck,
  Sparkles,
  Stamp,
  Sun,
  TrendingDown,
  Users,
  X,
} from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import { ITINERARY_PRICE_HUF } from '../types/itinerary';
import { formatHuf, formatStops, formatTripDates } from '../lib/format';
import { getOriginTransferCostHuf } from '../lib/data/cityCostEstimates';
import { ESSENTIALS_DISCLAIMER, getDestinationEssentials } from '../lib/data/destinationEssentials';
import { buildTemplateItinerary } from '../lib/itinerary/templateItinerary';
import { toItineraryRequest } from '../lib/services/dealService';
import { openAffiliateLink } from '../lib/openExternalUrl';
import { purchaseService } from '../lib/payments/purchaseService';
import { buildDealShareMessage, shareText } from '../lib/share/shareText';
import { flightSavingsHuf } from '../lib/sortDeals';
import { groupTotalHuf, resolveTravelers, roomsFor } from '../lib/travelers';
import { PARTNER_DISCLOSURE_SHORT } from '../content/legal';
import { useAppData } from '../state/AppDataContext';
import { useItineraryUnlock } from '../hooks/useItineraryUnlock';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { BudgetBadge } from './BudgetBadge';

interface DealDetailModalProps {
  deal: TravelDeal | null;
  /** The searched budget, for the budget comparison badge. */
  budgetHuf?: number;
  onClose: () => void;
  /** Hands off to the full itinerary sheet (the detail closes first). */
  onOpenItinerary: (deal: TravelDeal) => void;
  /** Called once the sheet has fully closed (iOS only, see RN Modal docs). */
  onDismiss?: () => void;
}

/** Rich destination view: costs, essentials, a free Day 1 preview and booking actions. */
export function DealDetailModal({ deal, budgetHuf, onClose, onOpenItinerary, onDismiss }: DealDetailModalProps) {
  return (
    <Modal
      visible={deal !== null}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      allowSwipeDismissal
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <SafeAreaProvider>
        {deal ? (
          <DetailContent key={deal.id} deal={deal} budgetHuf={budgetHuf} onClose={onClose} onOpenItinerary={onOpenItinerary} />
        ) : null}
      </SafeAreaProvider>
    </Modal>
  );
}

function DetailContent({
  deal,
  budgetHuf,
  onClose,
  onOpenItinerary,
}: {
  deal: TravelDeal;
  budgetHuf?: number;
  onClose: () => void;
  onOpenItinerary: (deal: TravelDeal) => void;
}) {
  const { savedIds, toggleSaved } = useAppData();
  const saved = savedIds.has(deal.id);
  const share = () =>
    shareText(buildDealShareMessage(deal, budgetHuf), `${deal.destinationCity} – ${deal.durationNights} éjszaka`);
  const tripDates = formatTripDates(deal.departDate, deal.returnDate);

  return (
    <SafeAreaView style={styles.root} edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.city} accessibilityRole="header" numberOfLines={1}>
            {deal.destinationCity}
          </Text>
          <Text style={styles.country} numberOfLines={1}>
            {deal.destinationCountry} · {deal.origin} → {deal.airportCode}
          </Text>
        </View>
        <HeaderButton label={saved ? 'Eltávolítás a mentettek közül' : 'Mentés'} onPress={() => toggleSaved(deal)}>
          <Heart size={21} color={saved ? colors.accent : colors.ink} fill={saved ? colors.accent : 'transparent'} />
        </HeaderButton>
        <HeaderButton label="Megosztás" onPress={share}>
          <Share2 size={20} color={colors.ink} />
        </HeaderButton>
        <HeaderButton label="Bezárás" onPress={onClose}>
          <X size={22} color={colors.ink} />
        </HeaderButton>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badges}>
          {deal.airlineName ? <Badge icon={<Plane size={13} color={colors.inkMuted} />} label={deal.airlineName} /> : null}
          {deal.stopsCount !== undefined ? (
            <Badge
              label={
                deal.stopsCount > 0 && deal.viaAirport
                  ? `${formatStops(deal.stopsCount)} · ${deal.viaAirport}`
                  : formatStops(deal.stopsCount)
              }
              tone={deal.stopsCount === 0 ? 'success' : 'neutral'}
            />
          ) : null}
          <Badge
            icon={<CalendarDays size={13} color={colors.primary} />}
            label={tripDates ? `${deal.durationNights} éjszaka · ${tripDates}` : `${deal.durationNights} éjszaka`}
            tone="primary"
          />
          {resolveTravelers(deal) > 1 ? (
            <Badge icon={<Users size={13} color={colors.primary} />} label={`${resolveTravelers(deal)} fő`} tone="primary" />
          ) : null}
        </View>

        <View style={styles.insight}>
          <Sparkles size={15} color={colors.primary} />
          <Text style={styles.insightText}>{deal.aiHighlightHu}</Text>
        </View>

        <CostCard deal={deal} budgetHuf={budgetHuf} />
        <EssentialsCard deal={deal} />
        <ItineraryTeaser deal={deal} onOpenItinerary={onOpenItinerary} />

        <Text style={styles.disclosure}>{PARTNER_DISCLOSURE_SHORT}</Text>
      </ScrollView>

      <ActionBar deal={deal} />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Cost breakdown
// ---------------------------------------------------------------------------

function CostCard({ deal, budgetHuf }: { deal: TravelDeal; budgetHuf?: number }) {
  const nights = Math.max(1, deal.durationNights);
  const transferHuf = getOriginTransferCostHuf(deal.origin);
  const savings = flightSavingsHuf(deal);
  const travelers = resolveTravelers(deal);
  const rooms = roomsFor(travelers);

  return (
    <View style={styles.card}>
      <View style={styles.totalRow}>
        <View style={styles.flex}>
          <Text style={styles.cardEyebrow}>{travelers > 1 ? 'Becsült költség fejenként' : 'Becsült összköltség, 1 főre'}</Text>
          <Text style={styles.total}>{formatHuf(deal.totalEstimatedHuf)}</Text>
        </View>
        <BudgetBadge total={deal.totalEstimatedHuf} budgetHuf={budgetHuf} overBudget={deal.overBudget} />
      </View>

      {travelers > 1 ? (
        <View style={styles.groupTotal} accessible accessibilityLabel={`Összesen ${travelers} főre: ${formatHuf(groupTotalHuf(deal))}`}>
          <Users size={16} color={colors.primary} />
          <Text style={styles.groupTotalLabel}>Összesen {travelers} főre</Text>
          <Text style={styles.groupTotalValue}>{formatHuf(groupTotalHuf(deal))}</Text>
        </View>
      ) : null}

      <View style={styles.divider} />

      <CostRow
        color={colors.costFlight}
        label="Repjegy"
        sub={`oda-vissza${deal.airlineName ? `, ${deal.airlineName}` : ''}`}
        value={deal.flightPriceHuf}
      />
      <CostRow
        color={colors.costStay}
        label="Szállás"
        sub={
          travelers > 1
            ? `${formatHuf(deal.stayTotalHuf / nights)} / fő / éj × ${deal.durationNights} · ${rooms} szoba, 2 fő / szoba`
            : `${formatHuf(deal.stayTotalHuf / nights)} / éj × ${deal.durationNights}`
        }
        value={deal.stayTotalHuf}
      />
      <CostRow
        color={colors.costLocal}
        label="Helyi költés"
        sub={`kb. ${formatHuf(deal.dailySpendTotalHuf / nights)} / nap: étel, közlekedés, belépők`}
        value={deal.dailySpendTotalHuf}
      />

      {savings !== null && savings >= 1000 ? (
        <View style={styles.note}>
          <TrendingDown size={15} color={colors.success} />
          <Text style={[styles.noteText, { color: colors.success }]}>
            A repjegy {formatHuf(savings)}-tal olcsóbb a szokásos árnál ezen az útvonalon.
          </Text>
        </View>
      ) : null}
      {transferHuf > 0 ? (
        <View style={styles.note}>
          <Bus size={15} color={colors.inkMuted} />
          <Text style={styles.noteText}>
            Plusz transzfer a reptérig kb. {formatHuf(transferHuf)} (nincs benne az összegben).
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function CostRow({ color, label, sub, value }: { color: string; label: string; sub: string; value: number }) {
  return (
    <View style={styles.costRow} accessible accessibilityLabel={`${label}: ${formatHuf(value)}, ${sub}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={styles.flex}>
        <Text style={styles.costLabel}>{label}</Text>
        <Text style={styles.costSub} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      <Text style={styles.costValue}>{formatHuf(value)}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Travel essentials
// ---------------------------------------------------------------------------

function EssentialsCard({ deal }: { deal: TravelDeal }) {
  const essentials = getDestinationEssentials(deal.destinationCountry, deal.airportCode);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Tudnivalók</Text>
      <Essential icon={<Sun size={17} color={colors.primary} />} label="Legjobb időszak" text={essentials.bestSeason} />
      <Essential icon={<CreditCard size={17} color={colors.primary} />} label="Pénz és fizetés" text={essentials.money} />
      <Essential icon={<Stamp size={17} color={colors.primary} />} label="Beutazás" text={essentials.entry} />
      <Text style={styles.disclosure}>{ESSENTIALS_DISCLAIMER}</Text>
    </View>
  );
}

function Essential({ icon, label, text }: { icon: ReactNode; label: string; text: string }) {
  return (
    <View style={styles.essential}>
      <View style={styles.essentialIcon}>{icon}</View>
      <View style={styles.flex}>
        <Text style={styles.essentialLabel}>{label}</Text>
        <Text style={styles.body}>{text}</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Free Day 1 preview + paywall
// ---------------------------------------------------------------------------

function ItineraryTeaser({ deal, onOpenItinerary }: { deal: TravelDeal; onOpenItinerary: (deal: TravelDeal) => void }) {
  const { unlockedIds } = useAppData();
  const { unlock, busy } = useItineraryUnlock(deal);
  const preview = useMemo(() => buildTemplateItinerary(toItineraryRequest(deal)), [deal]);
  const [firstDay, ...lockedDays] = preview.days;
  const unlocked = unlockedIds.has(deal.id);
  const isDemo = purchaseService.mode === 'preview';

  const handleUnlock = async () => {
    if (await unlock()) onOpenItinerary(deal);
  };

  return (
    <View style={styles.card}>
      <View style={styles.teaserHeader}>
        <Text style={styles.cardTitle}>Útiterv</Text>
        <Text style={styles.freeBadge}>1. nap ingyen</Text>
      </View>

      <View style={styles.dayCard}>
        <Text style={styles.dayNumber}>1. nap</Text>
        <Text style={styles.dayTitle}>{firstDay.title}</Text>
        {firstDay.slots.map((slot, index) => (
          <View key={index} style={styles.slot}>
            <Text style={styles.slotTime}>{slot.time}</Text>
            <View style={styles.flex}>
              <Text style={styles.body}>{slot.activity}</Text>
              {slot.tip ? <Text style={styles.tip}>Tipp: {slot.tip}</Text> : null}
            </View>
          </View>
        ))}
      </View>

      {unlocked ? (
        <PrimaryButton
          label="Teljes útiterv megnyitása"
          icon={<CircleCheck size={18} color={colors.onPrimary} />}
          onPress={() => onOpenItinerary(deal)}
        />
      ) : (
        <View style={styles.paywall}>
          <View style={styles.paywallHeader}>
            <View style={styles.lockIcon}>
              <LockKeyhole size={18} color={colors.onPrimary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.paywallTitle}>Még {lockedDays.length} nap, óráról órára</Text>
              <Text style={styles.paywallText}>Napi program, spórolós evés, reptéri transzfer. Offline is elérhető.</Text>
            </View>
          </View>
          {lockedDays.slice(0, 3).map((day) => (
            <Text key={day.day} style={styles.lockedDay} numberOfLines={1}>
              {day.day}. nap · {day.title}
            </Text>
          ))}
          {lockedDays.length > 3 ? <Text style={styles.lockedDay}>+ még {lockedDays.length - 3} nap</Text> : null}
          <PrimaryButton
            label={isDemo ? 'Teljes útiterv feloldása' : `Teljes útiterv – ${formatHuf(ITINERARY_PRICE_HUF)}`}
            onPress={handleUnlock}
            busy={busy}
          />
          <Text style={styles.paywallFootnote}>
            {isDemo
              ? 'Demó mód: most ingyenes, nincs terhelés.'
              : 'Egyszeri vásárlás, nem előfizetés. A készülékeden marad.'}
          </Text>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Booking actions
// ---------------------------------------------------------------------------

function ActionBar({ deal }: { deal: TravelDeal }) {
  const chooseExtra = () =>
    Alert.alert('eSIM vagy biztosítás', 'Mobilnet és utasbiztosítás partnereinknél.', [
      { text: 'eSIM', onPress: () => openAffiliateLink(deal, 'esim') },
      { text: 'Utasbiztosítás', onPress: () => openAffiliateLink(deal, 'insurance') },
      { text: 'Mégse', style: 'cancel' },
    ]);

  return (
    <View style={styles.actionBar}>
      <ActionButton
        label="Repjegy"
        icon={Plane}
        primary
        onPress={() => openAffiliateLink(deal, 'flight')}
      />
      <ActionButton label="Szállás" icon={BedDouble} onPress={() => openAffiliateLink(deal, 'stay')} />
      <ActionButton label="eSIM / Biztosítás" icon={ShieldCheck} onPress={chooseExtra} compact />
    </View>
  );
}

function ActionButton({
  label,
  icon: Icon,
  primary,
  compact,
  onPress,
}: {
  label: string;
  icon: typeof Plane;
  primary?: boolean;
  compact?: boolean;
  onPress: () => void;
}) {
  const color = primary ? colors.onPrimary : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Megnyitja a böngészőben"
      style={({ pressed }) => [
        styles.actionButton,
        primary ? styles.actionPrimary : styles.actionSecondary,
        compact && styles.actionCompact,
        pressed && styles.pressed,
      ]}
    >
      <Icon size={17} color={color} />
      <Text style={[styles.actionLabel, { color }, compact && styles.actionLabelCompact]} numberOfLines={2}>
        {label}
      </Text>
      {primary ? <ArrowUpRight size={15} color={color} /> : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function HeaderButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.headerButton, pressed && styles.headerButtonPressed]}
    >
      {children}
    </Pressable>
  );
}

function Badge({ icon, label, tone = 'neutral' }: { icon?: ReactNode; label: string; tone?: 'neutral' | 'success' | 'primary' }) {
  return (
    <View style={[styles.badge, tone === 'success' && styles.badgeSuccess, tone === 'primary' && styles.badgePrimary]}>
      {icon}
      <Text
        style={[styles.badgeText, tone === 'success' && styles.badgeTextSuccess, tone === 'primary' && styles.badgeTextPrimary]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

function PrimaryButton({ label, icon, busy, onPress }: { label: string; icon?: ReactNode; busy?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      style={({ pressed }) => [styles.cta, (pressed || busy) && styles.ctaPressed]}
    >
      {busy ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <>
          {icon}
          <Text style={styles.ctaLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerText: { flex: 1, gap: 2 },
  city: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4, color: colors.ink },
  country: { fontSize: 14, color: colors.inkMuted },
  headerButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  headerButtonPressed: { backgroundColor: colors.surfaceMuted },
  content: { gap: spacing.lg, padding: spacing.lg, paddingBottom: spacing.xxl },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  badgeSuccess: { backgroundColor: colors.successSoft },
  badgePrimary: { backgroundColor: colors.primarySoft },
  badgeText: { fontSize: 13, fontWeight: '600', color: colors.inkMuted },
  badgeTextSuccess: { color: colors.success },
  badgeTextPrimary: { color: colors.primary },
  insight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  insightText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.ink },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  cardEyebrow: { fontSize: 13, color: colors.inkMuted },
  totalRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  total: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5, color: colors.ink, fontVariant: ['tabular-nums'] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  groupTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  groupTotalLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.primary },
  groupTotalValue: { fontSize: 17, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  costRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  costLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  costSub: { fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  costValue: { fontSize: 15, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noteText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  essential: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  essentialIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  essentialLabel: { fontSize: 13, fontWeight: '700', color: colors.inkMuted },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  teaserHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  freeBadge: {
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
    color: colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  dayCard: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.background },
  dayNumber: { fontSize: 13, fontWeight: '700', color: colors.primary },
  dayTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: -spacing.sm },
  slot: { flexDirection: 'row', gap: spacing.md },
  slotTime: { width: 70, fontSize: 14, fontWeight: '700', color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  tip: { marginTop: 2, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  paywall: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.surface,
  },
  paywallHeader: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xs },
  lockIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
  },
  paywallTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  paywallText: { fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  lockedDay: { fontSize: 14, color: colors.inkFaint, paddingLeft: spacing.xs },
  paywallFootnote: { fontSize: 12, lineHeight: 17, color: colors.inkFaint, textAlign: 'center' },
  cta: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  ctaPressed: { backgroundColor: colors.primaryPressed },
  ctaLabel: { fontSize: 16, fontWeight: '800', color: colors.onPrimary },
  disclosure: { fontSize: 12, lineHeight: 17, color: colors.inkFaint },
  actionBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionButton: {
    flex: 1,
    minHeight: TOUCH_TARGET + 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  actionPrimary: { backgroundColor: colors.primary },
  actionSecondary: { backgroundColor: colors.primarySoft },
  actionCompact: { flex: 1.25 },
  actionLabel: { fontSize: 15, fontWeight: '700' },
  actionLabelCompact: { flexShrink: 1, fontSize: 13, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});

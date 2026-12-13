import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
  Lightbulb,
  LockKeyhole,
  Plane,
  Share2,
  ShieldCheck,
  Smartphone,
  Ticket,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import type { Itinerary } from '../types/itinerary';
import { formatHuf } from '../lib/format';
import type { AffiliateKind } from '../lib/affiliate/buildAffiliateUrl';
import { openAffiliateLink } from '../lib/openExternalUrl';
import { buildTemplateItinerary } from '../lib/itinerary/templateItinerary';
import { purchaseService } from '../lib/payments/purchaseService';
import { fetchItinerary, toItineraryRequest } from '../lib/services/dealService';
import { buildItineraryShareMessage, shareText } from '../lib/share/shareText';
import { getUnlockedItinerary } from '../lib/storage/appStorage';
import { PARTNER_DISCLOSURE_SHORT } from '../content/legal';
import { useAppData } from '../state/AppDataContext';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';

interface ItineraryModalProps {
  deal: TravelDeal | null;
  onClose: () => void;
}

/** Full-height sheet: a locked preview with purchase flow, or the unlocked day-by-day plan. */
export function ItineraryModal({ deal, onClose }: ItineraryModalProps) {
  return (
    <Modal
      visible={deal !== null}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      allowSwipeDismissal
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        {deal ? <ItineraryContent key={deal.id} deal={deal} onClose={onClose} /> : null}
      </SafeAreaProvider>
    </Modal>
  );
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'locked' }
  | { kind: 'unlocking' }
  | { kind: 'unlocked'; itinerary: Itinerary };

function ItineraryContent({ deal, onClose }: { deal: TravelDeal; onClose: () => void }) {
  const { recordUnlock } = useAppData();
  const [state, setState] = useState<ViewState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    getUnlockedItinerary(deal.id).then((stored) => {
      if (!cancelled) setState(stored ? { kind: 'unlocked', itinerary: stored } : { kind: 'locked' });
    });
    return () => {
      cancelled = true;
    };
  }, [deal.id]);

  const unlock = useCallback(async () => {
    setState({ kind: 'unlocking' });
    const purchase = await purchaseService.purchaseItinerary(deal);
    if (purchase.status !== 'success') {
      setState({ kind: 'locked' });
      if (purchase.status === 'error') Alert.alert('A vásárlás nem sikerült', purchase.message);
      return;
    }
    const { itinerary } = await fetchItinerary(deal, purchase.transactionId);
    try {
      await recordUnlock(deal, itinerary, purchase.transactionId);
    } catch {
      Alert.alert('Mentési hiba', 'Az útitervet most megnézheted, de nem sikerült elmenteni a készülékre.');
    }
    setState({ kind: 'unlocked', itinerary });
  }, [deal, recordUnlock]);

  const itinerary = state.kind === 'unlocked' ? state.itinerary : null;

  return (
    <SafeAreaView style={styles.root} edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>Útiterv</Text>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {deal.destinationCity}, {deal.durationNights} éjszaka
          </Text>
        </View>
        {itinerary ? (
          <Pressable
            onPress={() => shareText(buildItineraryShareMessage(itinerary), `${itinerary.destinationCity} – útiterv`)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Útiterv megosztása"
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <Share2 size={21} color={colors.ink} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Útiterv bezárása"
          style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>

      {state.kind === 'loading' ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : itinerary ? (
        <ItineraryBody itinerary={itinerary} deal={deal} />
      ) : (
        <LockedPreview deal={deal} busy={state.kind === 'unlocking'} onUnlock={unlock} />
      )}
    </SafeAreaView>
  );
}

function LockedPreview({ deal, busy, onUnlock }: { deal: TravelDeal; busy: boolean; onUnlock: () => void }) {
  // The template gives an honest preview of the structure without revealing the plan.
  const preview = useMemo(() => buildTemplateItinerary(toItineraryRequest(deal)), [deal]);
  const isDemo = purchaseService.mode === 'demo';
  const ctaLabel = isDemo ? 'Útiterv feloldása' : `Feloldás – ${formatHuf(purchaseService.priceHuf)}`;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.lockCard}>
        <View style={styles.lockIcon}>
          <LockKeyhole size={24} color={colors.onPrimary} />
        </View>
        <Text style={styles.lockTitle}>{preview.days.length} napos program, időpontokkal</Text>
        <Text style={styles.body}>Transzfer, napi beosztás, olcsó evés. Offline is.</Text>
      </View>

      <View style={styles.infoBlock}>
        {preview.days.map((day) => (
          <View key={day.day} style={styles.previewRow}>
            <CalendarCheck size={16} color={colors.inkFaint} />
            <Text style={styles.previewText} numberOfLines={1}>
              <Text style={styles.previewDay}>{day.day}. nap · </Text>
              {day.title}
            </Text>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onUnlock}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        style={({ pressed }) => [styles.cta, (pressed || busy) && styles.ctaPressed]}
      >
        {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.ctaLabel}>{ctaLabel}</Text>}
      </Pressable>
      <Text style={styles.footnote}>
        {isDemo ? 'Demó mód: most ingyenes.' : 'Egyszeri vásárlás, a készüléken marad.'}
      </Text>

      <BookingLinks deal={deal} />
    </ScrollView>
  );
}

function ItineraryBody({ itinerary, deal }: { itinerary: Itinerary; deal: TravelDeal }) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.summary}>{itinerary.summary}</Text>

      <BookingLinks deal={deal} />

      <InfoBlock icon={<Plane size={18} color={colors.primary} />} title="Reptérről a belvárosba">
        <Text style={styles.body}>{itinerary.airportTransfer}</Text>
      </InfoBlock>

      {itinerary.days.map((day) => (
        <View key={day.day} style={styles.day}>
          <View style={styles.dayHeader}>
            <Text style={styles.dayNumber}>{day.day}. nap</Text>
            <Text style={styles.dayTitle}>{day.title}</Text>
          </View>
          {day.slots.map((slot, index) => (
            <View key={`${day.day}-${index}`} style={styles.slot}>
              <Text style={styles.slotTime}>{slot.time}</Text>
              <View style={styles.slotBody}>
                <Text style={styles.body}>{slot.activity}</Text>
                {slot.tip ? <Text style={styles.tip}>Tipp: {slot.tip}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      ))}

      <InfoBlock icon={<Utensils size={18} color={colors.primary} />} title="Evés olcsón">
        <BulletList items={itinerary.foodTips} />
      </InfoBlock>

      <InfoBlock icon={<Lightbulb size={18} color={colors.primary} />} title="Spórolási tippek">
        <BulletList items={itinerary.savingTips} />
      </InfoBlock>

      <Text style={styles.footnote}>
        Az időpontok és árak tájékoztató jellegűek, indulás előtt érdemes ellenőrizni őket.
      </Text>
    </ScrollView>
  );
}

const BOOKING_LINKS: { key: AffiliateKind; label: string; icon: LucideIcon }[] = [
  { key: 'flight', label: 'Repjegy', icon: Plane },
  { key: 'stay', label: 'Szállás', icon: BedDouble },
  { key: 'activity', label: 'Programok', icon: Ticket },
  { key: 'esim', label: 'eSIM', icon: Smartphone },
  { key: 'insurance', label: 'Utasbiztosítás', icon: ShieldCheck },
];

/** Affiliate shortcuts for everything the trip needs. */
function BookingLinks({ deal }: { deal: TravelDeal }) {
  return (
    <View style={styles.infoBlock}>
      <Text style={styles.infoTitle}>Foglalás</Text>
      <View style={styles.linkGrid}>
        {BOOKING_LINKS.map(({ key, label, icon: Icon }) => (
          <Pressable
            key={key}
            onPress={() => openAffiliateLink(deal, key)}
            accessibilityRole="link"
            accessibilityLabel={label}
            accessibilityHint="Megnyitja a böngészőben"
            style={({ pressed }) => [styles.linkTile, pressed && styles.linkTilePressed]}
          >
            <Icon size={18} color={colors.primary} />
            <Text style={styles.linkLabel} numberOfLines={1}>
              {label}
            </Text>
            <ArrowUpRight size={14} color={colors.inkFaint} />
          </Pressable>
        ))}
      </View>
      <Text style={styles.disclosure}>{PARTNER_DISCLOSURE_SHORT}</Text>
    </View>
  );
}

function InfoBlock({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <View style={styles.infoBlock}>
      <View style={styles.infoHeader}>
        {icon}
        <Text style={styles.infoTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={[styles.body, styles.bulletText]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockCard: {
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  lockIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  lockTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  previewText: {
    flex: 1,
    fontSize: 15,
    color: colors.inkMuted,
  },
  previewDay: {
    fontWeight: '700',
    color: colors.ink,
  },
  cta: {
    minHeight: TOUCH_TARGET + 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  ctaPressed: {
    backgroundColor: colors.primaryPressed,
  },
  ctaLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.onPrimary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.accent,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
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
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  summary: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  infoBlock: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  day: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  dayHeader: {
    gap: 2,
  },
  dayNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  dayTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  slot: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  slotTime: {
    width: 76,
    fontSize: 14,
    fontWeight: '700',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  slotBody: {
    flex: 1,
    gap: spacing.xs,
  },
  tip: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
  },
  bullets: {
    gap: spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bulletDot: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.accent,
  },
  bulletText: {
    flex: 1,
  },
  linkGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  linkTile: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: TOUCH_TARGET + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  disclosure: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkFaint,
  },
  linkTilePressed: {
    opacity: 0.8,
  },
  linkLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  footnote: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkFaint,
    textAlign: 'center',
  },
});

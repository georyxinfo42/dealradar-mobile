import { useMemo, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Lightbulb, Plane, Utensils, X } from 'lucide-react-native';
import type { TravelDeal } from '../types/deals';
import type { Itinerary } from '../types/itinerary';
import { buildTemplateItinerary } from '../lib/itinerary/templateItinerary';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';

interface ItineraryModalProps {
  deal: TravelDeal | null;
  onClose: () => void;
}

/** Full-height sheet with a day-by-day plan for the selected deal. */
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
        {deal ? <ItineraryContent deal={deal} onClose={onClose} /> : null}
      </SafeAreaProvider>
    </Modal>
  );
}

function ItineraryContent({ deal, onClose }: { deal: TravelDeal; onClose: () => void }) {
  // Generated on-device from the built-in template; AI-written plans need a backend.
  const itinerary: Itinerary = useMemo(
    () =>
      buildTemplateItinerary({
        dealId: deal.id,
        destinationCity: deal.destinationCity,
        destinationCountry: deal.destinationCountry,
        airportCode: deal.airportCode,
        durationNights: deal.durationNights,
        dailySpendTotalHuf: deal.dailySpendTotalHuf,
        transferNote: deal.transferNote,
        tags: deal.tags,
      }),
    [deal],
  );

  return (
    <SafeAreaView style={styles.root} edges={Platform.OS === 'ios' ? ['bottom'] : ['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>Útiterv</Text>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {itinerary.destinationCity}, {itinerary.durationNights} éjszaka
          </Text>
        </View>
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

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.summary}>{itinerary.summary}</Text>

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
    </SafeAreaView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  footnote: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkFaint,
    textAlign: 'center',
  },
});

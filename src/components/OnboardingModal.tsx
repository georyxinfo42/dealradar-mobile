import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Check, PiggyBank, PlaneTakeoff, Scale, Sofa, type LucideIcon } from 'lucide-react-native';
import type { AirportCode, TravelStyle } from '../types/deals';
import { ORIGIN_LABELS, formatHuf } from '../lib/format';
import {
  DEFAULT_ONBOARDING_BUDGET,
  ONBOARDING_BUDGETS,
  TRAVEL_STYLES,
  TRAVEL_STYLE_DESCRIPTIONS,
  TRAVEL_STYLE_LABELS,
} from '../lib/onboarding';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';

export interface OnboardingResult {
  origin: AirportCode;
  travelStyle: TravelStyle;
  budgetHuf: number;
}

interface OnboardingModalProps {
  visible: boolean;
  /** Pre-selected answers (current preferences when re-opened from Settings). */
  initial: Partial<OnboardingResult>;
  onComplete: (result: OnboardingResult) => void;
  onSkip: () => void;
}

const ORIGINS = Object.keys(ORIGIN_LABELS) as AirportCode[];

const STYLE_ICONS: Record<TravelStyle, LucideIcon> = { budget: PiggyBank, balanced: Scale, comfort: Sofa };

const BUDGET_HINTS: Record<(typeof ONBOARDING_BUDGETS)[number], string> = {
  65_000: 'Hétvégi city break',
  120_000: 'Hosszú hétvége',
  220_000: '4–5 éj, akár tengerpart',
  400_000: 'Egy hét, akár Ázsia',
};

/** Two-step first-launch sheet: home airport + travel style, then typical budget. */
export function OnboardingModal({ visible, initial, onComplete, onSkip }: OnboardingModalProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onSkip}>
      <SafeAreaProvider>
        {/* Re-mount on every open so a re-run starts from step 1 with fresh answers. */}
        {visible ? <OnboardingSheet initial={initial} onComplete={onComplete} onSkip={onSkip} /> : null}
      </SafeAreaProvider>
    </Modal>
  );
}

function OnboardingSheet({ initial, onComplete, onSkip }: Omit<OnboardingModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<1 | 2>(1);
  const [origin, setOrigin] = useState<AirportCode>(initial.origin ?? 'BUD');
  const [style, setStyle] = useState<TravelStyle>(initial.travelStyle ?? 'balanced');
  const [budget, setBudget] = useState<number>(
    ONBOARDING_BUDGETS.find((b) => b === initial.budgetHuf) ?? DEFAULT_ONBOARDING_BUDGET,
  );

  return (
    <View style={styles.root}>
      <View style={styles.backdrop} />
      <View style={[styles.sheet, { marginTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.topBar}>
          {step === 2 ? (
            <Pressable
              onPress={() => setStep(1)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Vissza"
              style={styles.iconButton}
            >
              <ArrowLeft size={22} color={colors.ink} />
            </Pressable>
          ) : (
            <View style={styles.brandIcon}>
              <PlaneTakeoff size={20} color={colors.onPrimary} />
            </View>
          )}
          <View style={styles.dots} accessible accessibilityLabel={`${step}. lépés a 2-ből`}>
            <View style={[styles.dot, styles.dotActive]} />
            <View style={[styles.dot, step === 2 && styles.dotActive]} />
          </View>
          <Pressable onPress={onSkip} hitSlop={8} accessibilityRole="button" style={styles.skip}>
            <Text style={styles.skipLabel}>Kihagyás</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {step === 1 ? (
            <>
              <View style={styles.intro}>
                <Text style={styles.title} accessibilityRole="header">
                  Szabjuk rád az ajánlatokat
                </Text>
                <Text style={styles.subtitle}>Két gyors kérdés, utána rögtön mutatjuk, hova jutsz el.</Text>
              </View>

              <Question title="Honnan indulsz?">
                <View style={styles.segment}>
                  {ORIGINS.map((code) => (
                    <Segment
                      key={code}
                      label={ORIGIN_LABELS[code]}
                      sub={code}
                      selected={origin === code}
                      onPress={() => setOrigin(code)}
                    />
                  ))}
                </View>
              </Question>

              <Question title="Milyen utazó vagy?">
                {TRAVEL_STYLES.map((key) => (
                  <OptionRow
                    key={key}
                    icon={STYLE_ICONS[key]}
                    title={TRAVEL_STYLE_LABELS[key]}
                    description={TRAVEL_STYLE_DESCRIPTIONS[key]}
                    selected={style === key}
                    onPress={() => setStyle(key)}
                  />
                ))}
              </Question>
            </>
          ) : (
            <>
              <View style={styles.intro}>
                <Text style={styles.title} accessibilityRole="header">
                  Mennyit szánsz egy útra?
                </Text>
                <Text style={styles.subtitle}>Fejenként, repjeggyel, szállással és helyi költéssel együtt.</Text>
              </View>
              <View style={styles.budgetGrid}>
                {ONBOARDING_BUDGETS.map((value) => {
                  const selected = budget === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setBudget(value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [styles.budgetTile, selected && styles.selected, pressed && styles.pressed]}
                    >
                      <Text style={[styles.budgetValue, selected && styles.selectedText]}>{formatHuf(value)}</Text>
                      <Text style={styles.budgetHint}>{BUDGET_HINTS[value]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.footnote}>Bármikor módosíthatod a keresésnél vagy a Beállításokban.</Text>
            </>
          )}
        </ScrollView>

        <Pressable
          onPress={() => (step === 1 ? setStep(2) : onComplete({ origin, travelStyle: style, budgetHuf: budget }))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
        >
          <Text style={styles.ctaLabel}>{step === 1 ? 'Tovább' : 'Mutasd az ajánlatokat'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.question}>
      <Text style={styles.questionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Segment({ label, sub, selected, onPress }: { label: string; sub: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label} (${sub})`}
      style={({ pressed }) => [styles.segmentItem, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text style={[styles.segmentLabel, selected && styles.selectedText]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.segmentSub}>{sub}</Text>
    </Pressable>
  );
}

function OptionRow({
  icon: Icon,
  title,
  description,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
        <Icon size={20} color={selected ? colors.onPrimary : colors.primary} />
      </View>
      <View style={styles.optionText}>
        <Text style={[styles.optionTitle, selected && styles.selectedText]}>{title}</Text>
        <Text style={styles.optionDescription}>{description}</Text>
      </View>
      {selected ? <Check size={20} color={colors.primary} strokeWidth={2.6} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.backdrop },
  sheet: {
    maxHeight: '100%',
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    backgroundColor: colors.background,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TOUCH_TARGET },
  brandIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm + 2,
    backgroundColor: colors.accent,
  },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.primary },
  skip: { minHeight: TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },
  skipLabel: { fontSize: 15, fontWeight: '600', color: colors.inkMuted },
  content: { gap: spacing.xl, paddingBottom: spacing.md },
  intro: { gap: spacing.sm },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.4, color: colors.ink },
  subtitle: { fontSize: 15, lineHeight: 21, color: colors.inkMuted },
  question: { gap: spacing.sm },
  questionTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: colors.inkMuted },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segmentItem: {
    flex: 1,
    minHeight: TOUCH_TARGET + 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  segmentLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  segmentSub: { fontSize: 12, fontWeight: '600', color: colors.inkFaint },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm + 2,
    backgroundColor: colors.primarySoft,
  },
  optionIconSelected: { backgroundColor: colors.primary },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  optionDescription: { fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  selectedText: { color: colors.primary },
  pressed: { opacity: 0.85 },
  budgetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  budgetTile: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 84,
    justifyContent: 'center',
    gap: 4,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  budgetValue: { fontSize: 19, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  budgetHint: { fontSize: 13, color: colors.inkMuted },
  footnote: { fontSize: 13, lineHeight: 18, color: colors.inkFaint, textAlign: 'center' },
  cta: {
    minHeight: TOUCH_TARGET + 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  ctaPressed: { backgroundColor: colors.primaryPressed },
  ctaLabel: { fontSize: 16, fontWeight: '800', color: colors.onPrimary },
});

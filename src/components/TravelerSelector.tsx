import { memo } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { Minus, Plus, Users } from 'lucide-react-native';
import { TRAVELERS_MAX, TRAVELERS_MIN } from '../types/deals';
import { TRAVELER_PRESETS, clampTravelers, roomsFor } from '../lib/travelers';
import { formatHuf } from '../lib/format';
import { colors, radius, spacing } from '../lib/theme';
import { Chip } from './Chip';
import { StepButton } from './StepButton';

const PRESET_LABELS: Record<(typeof TRAVELER_PRESETS)[number], string> = {
  1: 'Egyedül',
  2: 'Ketten',
  4: 'Négyen',
};

interface TravelerSelectorProps {
  value: number;
  onChange: (travelers: number) => void;
  /** Valid per-person budget, for the group total hint. */
  budgetPerPersonHuf?: number;
}

function TravelerSelectorBase({ value, onChange, budgetPerPersonHuf }: TravelerSelectorProps) {
  const count = clampTravelers(value);
  const rooms = roomsFor(count);
  const set = (next: number) => onChange(clampTravelers(next));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') set(count + 1);
    if (event.nativeEvent.actionName === 'decrement') set(count - 1);
  };

  return (
    <View style={styles.root}>
      <View style={styles.chipRow}>
        {TRAVELER_PRESETS.map((preset) => (
          <Chip
            key={preset}
            label={PRESET_LABELS[preset]}
            selected={count === preset}
            onPress={() => set(preset)}
            accessibilityHint={`${preset} fő`}
          />
        ))}
      </View>

      <View style={[styles.stepper, count > 1 && styles.stepperGroup]}>
        <StepButton label="Eggyel kevesebb utazó" disabled={count <= TRAVELERS_MIN} onPress={() => set(count - 1)}>
          <Minus size={20} color={colors.ink} />
        </StepButton>

        <View
          style={styles.value}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Utazók száma"
          accessibilityValue={{ min: TRAVELERS_MIN, max: TRAVELERS_MAX, now: count, text: `${count} fő` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAccessibilityAction}
        >
          <View style={styles.valueRow}>
            <Users size={18} color={count > 1 ? colors.primary : colors.inkMuted} />
            <Text style={styles.count}>{count}</Text>
            <Text style={styles.unit}>fő</Text>
          </View>
          <Text style={styles.rooms}>{rooms === 1 ? '1 szoba' : `${rooms} szoba`}</Text>
        </View>

        <StepButton label="Eggyel több utazó" disabled={count >= TRAVELERS_MAX} onPress={() => set(count + 1)}>
          <Plus size={20} color={colors.ink} />
        </StepButton>
      </View>

      <Text style={styles.hint}>
        {count > 1
          ? `Az árak fejenként értendők, szobánként 2 fővel.${
              budgetPerPersonHuf ? ` Közös keret: ${formatHuf(budgetPerPersonHuf * count)}.` : ''
            }`
          : 'Az árak 1 főre, saját szobával.'}
      </Text>
    </View>
  );
}

export const TravelerSelector = memo(TravelerSelectorBase);

const styles = StyleSheet.create({
  root: {
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  stepperGroup: {
    borderColor: colors.primary,
  },
  value: {
    alignItems: 'center',
    gap: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  count: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  rooms: {
    fontSize: 12,
    color: colors.inkFaint,
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
  },
});

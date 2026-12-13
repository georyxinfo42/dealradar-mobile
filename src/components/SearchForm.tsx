import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search } from 'lucide-react-native';
import type { AirportCode, DealSearchInput, DurationPreset, Region } from '../types/deals';
import { DURATION_LABELS, ORIGIN_LABELS, REGION_LABELS, formatNumber } from '../lib/format';
import { dealSearchSchema } from '../lib/validation/dealSearch';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { Chip } from './Chip';

export const DEFAULT_SEARCH: DealSearchInput = {
  budgetHuf: 200_000,
  origin: 'BUD',
  region: 'anywhere',
  duration: 'weekend',
};

const BUDGET_PRESETS = [100_000, 200_000, 350_000, 500_000];

const ORIGINS = Object.keys(ORIGIN_LABELS) as AirportCode[];
const REGIONS = Object.keys(REGION_LABELS) as Region[];
const DURATIONS = Object.keys(DURATION_LABELS) as DurationPreset[];

type FieldErrors = Partial<Record<keyof DealSearchInput, string>>;

interface SearchFormProps {
  initialValue?: DealSearchInput;
  submitLabel?: string;
  onSubmit: (input: DealSearchInput) => void;
}

export function SearchForm({ initialValue = DEFAULT_SEARCH, submitLabel = 'Ajánlatok keresése', onSubmit }: SearchFormProps) {
  const [budgetText, setBudgetText] = useState(String(initialValue.budgetHuf));
  const [origin, setOrigin] = useState(initialValue.origin);
  const [region, setRegion] = useState(initialValue.region);
  const [duration, setDuration] = useState(initialValue.duration);
  const [errors, setErrors] = useState<FieldErrors>({});

  const budgetDigits = budgetText.replace(/\D/g, '');
  const budgetDisplay = budgetDigits ? formatNumber(Number(budgetDigits)) : '';

  const handleSubmit = () => {
    const result = dealSearchSchema.safeParse({
      budgetHuf: budgetDigits ? Number(budgetDigits) : Number.NaN,
      origin,
      region,
      duration,
    });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof DealSearchInput | undefined;
        if (field && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    onSubmit(result.data);
  };

  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <Text style={styles.label}>
          Mennyit szánsz rá összesen?
        </Text>
        <View style={[styles.budgetBox, errors.budgetHuf && styles.budgetBoxError]}>
          <TextInput
            value={budgetDisplay}
            onChangeText={(text) => {
              setBudgetText(text.replace(/\D/g, '').slice(0, 7));
              if (errors.budgetHuf) setErrors((e) => ({ ...e, budgetHuf: undefined }));
            }}
            keyboardType="number-pad"
            returnKeyType="done"
            placeholder="pl. 200 000"
            placeholderTextColor={colors.inkFaint}
            style={styles.budgetInput}
            accessibilityLabel="Teljes keret forintban"
            maxLength={10}
          />
          <Text style={styles.currency}>Ft</Text>
        </View>
        {errors.budgetHuf ? (
          <Text style={styles.error}>{errors.budgetHuf}</Text>
        ) : (
          <Text style={styles.hint}>Repjegy, szállás és költőpénz együtt, 1 főre.</Text>
        )}
        <View style={styles.chipRow}>
          {BUDGET_PRESETS.map((preset) => (
            <Chip
              key={preset}
              label={formatNumber(preset)}
              selected={Number(budgetDigits) === preset}
              onPress={() => {
                setBudgetText(String(preset));
                setErrors((e) => ({ ...e, budgetHuf: undefined }));
              }}
            />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Honnan indulsz?</Text>
        <View style={styles.chipRow}>
          {ORIGINS.map((code) => (
            <Chip key={code} label={ORIGIN_LABELS[code]} selected={origin === code} onPress={() => setOrigin(code)} />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Merre mennél?</Text>
        <View style={styles.chipRow}>
          {REGIONS.map((key) => (
            <Chip key={key} label={REGION_LABELS[key]} selected={region === key} onPress={() => setRegion(key)} />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Meddig maradnál?</Text>
        <View style={styles.chipRow}>
          {DURATIONS.map((key) => (
            <Chip key={key} label={DURATION_LABELS[key]} selected={duration === key} onPress={() => setDuration(key)} />
          ))}
        </View>
      </View>

      <Pressable
        onPress={handleSubmit}
        accessibilityRole="button"
        style={({ pressed }) => [styles.submit, pressed && styles.submitPressed]}
      >
        <Search size={20} color={colors.onPrimary} strokeWidth={2.4} />
        <Text style={styles.submitLabel}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xl,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  budgetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  budgetBoxError: {
    borderColor: colors.danger,
  },
  budgetInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '700',
    color: colors.ink,
    paddingVertical: spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  currency: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  hint: {
    fontSize: 13,
    color: colors.inkMuted,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  submit: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  submitPressed: {
    backgroundColor: colors.primaryPressed,
  },
  submitLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});

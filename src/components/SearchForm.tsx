import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronRight, MapPinned, Minus, Plus, Search, X } from 'lucide-react-native';
import {
  CUSTOM_NIGHTS_MAX,
  CUSTOM_NIGHTS_MIN,
  type AirportCode,
  type DealSearchInput,
  type DurationPreset,
  type Region,
} from '../types/deals';
import { DURATION_LABELS, ORIGIN_LABELS, REGION_LABELS, formatHufShort, formatNumber } from '../lib/format';
import { clampNights, presetTargetNights, resolveTripNights } from '../lib/providers/dealSelection';
import { countryFlag } from '../lib/data/destinationGeo';
import { DEFAULT_TRAVELERS, resolveTravelers } from '../lib/travelers';
import { BUDGET_MAX_HUF, BUDGET_MIN_HUF, dealSearchSchema } from '../lib/validation/dealSearch';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { Chip } from './Chip';
import { CountryPickerModal } from './CountryPickerModal';
import { StepButton } from './StepButton';
import { TravelerSelector } from './TravelerSelector';

export const DEFAULT_SEARCH: DealSearchInput = {
  budgetHuf: 200_000,
  origin: 'BUD',
  region: 'anywhere',
  duration: 'weekend',
  travelers: DEFAULT_TRAVELERS,
};

const BUDGET_PRESETS = [100_000, 200_000, 350_000, 500_000];
const ORIGINS = Object.keys(ORIGIN_LABELS) as AirportCode[];
const REGIONS = Object.keys(REGION_LABELS) as Region[];
const PRESETS: Exclude<DurationPreset, 'custom'>[] = ['weekend', 'short_trip', 'one_week', 'two_weeks'];

type FieldErrors = Partial<Record<keyof DealSearchInput, string>>;

interface SearchFormProps {
  initialValue?: DealSearchInput;
  submitLabel?: string;
  onSubmit: (input: DealSearchInput) => void;
}

export function SearchForm({ initialValue = DEFAULT_SEARCH, submitLabel = 'Keresés', onSubmit }: SearchFormProps) {
  const [budgetText, setBudgetText] = useState(String(initialValue.budgetHuf));
  const [origin, setOrigin] = useState(initialValue.origin);
  const [region, setRegion] = useState(initialValue.region);
  const [duration, setDuration] = useState(initialValue.duration);
  const [nightsText, setNightsText] = useState(String(resolveTripNights(initialValue).target));
  const [travelers, setTravelers] = useState(() => resolveTravelers(initialValue));
  const [countries, setCountries] = useState<string[]>(initialValue.countries ?? []);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  const budgetDigits = budgetText.replace(/\D/g, '');
  const budgetDisplay = budgetDigits ? formatNumber(Number(budgetDigits)) : '';
  const nights = nightsText ? Number(nightsText) : Number.NaN;
  const budgetValue = Number(budgetDigits);
  const validBudget = budgetValue >= BUDGET_MIN_HUF && budgetValue <= BUDGET_MAX_HUF ? budgetValue : undefined;

  const clearError = (field: keyof DealSearchInput) =>
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));

  const pickPreset = (preset: Exclude<DurationPreset, 'custom'>) => {
    setDuration(preset);
    setNightsText(String(presetTargetNights(preset)));
    clearError('customNights');
  };

  const setCustomNights = (value: number | string) => {
    setDuration('custom');
    setNightsText(typeof value === 'number' ? String(clampNights(value)) : value);
    clearError('customNights');
  };

  const step = (delta: number) => setCustomNights(Number.isNaN(nights) ? CUSTOM_NIGHTS_MIN : nights + delta);

  // A destination is either a region or specific countries picked on the map.
  const pickRegion = (key: Region) => {
    setRegion(key);
    setCountries([]);
  };

  const applyCountries = (picked: string[]) => {
    setCountries(picked);
    if (picked.length > 0) setRegion('anywhere');
    setPickerOpen(false);
  };

  const handleSubmit = () => {
    const result = dealSearchSchema.safeParse({
      budgetHuf: budgetDigits ? Number(budgetDigits) : Number.NaN,
      origin,
      region,
      duration,
      customNights: duration === 'custom' ? nights : undefined,
      travelers,
      countries,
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
      <Field label="Keret / fő" error={errors.budgetHuf}>
        <View style={[styles.budgetBox, errors.budgetHuf && styles.inputError]}>
          <TextInput
            value={budgetDisplay}
            onChangeText={(text) => {
              setBudgetText(text.replace(/\D/g, '').slice(0, 7));
              clearError('budgetHuf');
            }}
            keyboardType="number-pad"
            returnKeyType="done"
            placeholder="200 000"
            placeholderTextColor={colors.inkFaint}
            style={styles.budgetInput}
            accessibilityLabel="Teljes keret forintban, repjegy, szállás és költés együtt"
            maxLength={10}
          />
          <Text style={styles.currency}>Ft</Text>
        </View>
        <View style={styles.chipRow}>
          {BUDGET_PRESETS.map((preset) => (
            <Chip
              key={preset}
              label={formatHufShort(preset)}
              selected={Number(budgetDigits) === preset}
              onPress={() => {
                setBudgetText(String(preset));
                clearError('budgetHuf');
              }}
            />
          ))}
        </View>
      </Field>

      <Field label="Hány főre?">
        <TravelerSelector value={travelers} onChange={setTravelers} budgetPerPersonHuf={validBudget} />
      </Field>

      <Field label="Indulás">
        <View style={styles.segmented} accessibilityRole="radiogroup">
          {ORIGINS.map((code) => {
            const selected = origin === code;
            return (
              <Pressable
                key={code}
                onPress={() => setOrigin(code)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={ORIGIN_LABELS[code]}
                style={[styles.segment, selected && styles.segmentSelected]}
              >
                <Text style={[styles.segmentCode, selected && styles.segmentCodeSelected]}>{code}</Text>
                <Text style={[styles.segmentCity, selected && styles.segmentCitySelected]} numberOfLines={1}>
                  {ORIGIN_LABELS[code]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Field>

      <Field label="Cél">
        <View style={styles.chipRow}>
          {REGIONS.map((key) => (
            <Chip
              key={key}
              label={REGION_LABELS[key]}
              selected={countries.length === 0 && region === key}
              onPress={() => pickRegion(key)}
            />
          ))}
        </View>
        <Pressable
          onPress={() => setPickerOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={
            countries.length > 0 ? `Kiválasztott országok: ${countries.join(', ')}. Módosítás a térképen` : 'Ország választása térképen'
          }
          style={({ pressed }) => [styles.mapButton, countries.length > 0 && styles.mapButtonActive, pressed && styles.submitPressedSoft]}
        >
          <View style={[styles.mapIcon, countries.length > 0 && styles.mapIconActive]}>
            <MapPinned size={20} color={countries.length > 0 ? colors.onPrimary : colors.primary} />
          </View>
          <View style={styles.mapText}>
            <Text style={styles.mapTitle} numberOfLines={1}>
              {countries.length > 0
                ? countries.map((name) => `${countryFlag(name)} ${name}`).join(', ')
                : 'Térképen választok'}
            </Text>
            <Text style={styles.mapSub} numberOfLines={1}>
              {countries.length > 0 ? `${countries.length} ország · koppints a módosításhoz` : 'Egy vagy több ország kijelölése'}
            </Text>
          </View>
          {countries.length > 0 ? (
            <Pressable
              onPress={() => setCountries([])}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Országok törlése"
              style={({ pressed }) => [styles.clearCountries, pressed && styles.submitPressedSoft]}
            >
              <X size={18} color={colors.inkMuted} />
            </Pressable>
          ) : (
            <ChevronRight size={20} color={colors.inkFaint} />
          )}
        </Pressable>
      </Field>

      <Field label="Hossz" error={errors.customNights}>
        <View style={styles.chipRow}>
          {PRESETS.map((key) => (
            <Chip key={key} label={DURATION_LABELS[key]} selected={duration === key} onPress={() => pickPreset(key)} />
          ))}
        </View>
        <View style={[styles.stepper, duration === 'custom' && styles.stepperActive, errors.customNights && styles.inputError]}>
          <StepButton
            label="Egy éjszakával kevesebb"
            disabled={!Number.isNaN(nights) && nights <= CUSTOM_NIGHTS_MIN}
            onPress={() => step(-1)}
          >
            <Minus size={20} color={colors.ink} />
          </StepButton>
          <View style={styles.stepperValue}>
            <TextInput
              value={nightsText}
              onChangeText={(text) => setCustomNights(text.replace(/\D/g, '').slice(0, 2))}
              onBlur={() => !Number.isNaN(nights) && setNightsText(String(clampNights(nights)))}
              keyboardType="number-pad"
              returnKeyType="done"
              maxLength={2}
              selectTextOnFocus
              style={styles.nightsInput}
              accessibilityLabel={`Éjszakák száma, ${CUSTOM_NIGHTS_MIN}–${CUSTOM_NIGHTS_MAX}`}
            />
            <Text style={styles.nightsUnit}>éj</Text>
          </View>
          <StepButton
            label="Egy éjszakával több"
            disabled={!Number.isNaN(nights) && nights >= CUSTOM_NIGHTS_MAX}
            onPress={() => step(1)}
          >
            <Plus size={20} color={colors.ink} />
          </StepButton>
        </View>
      </Field>

      <Pressable
        onPress={handleSubmit}
        accessibilityRole="button"
        style={({ pressed }) => [styles.submit, pressed && styles.submitPressed]}
      >
        <Search size={20} color={colors.onPrimary} strokeWidth={2.4} />
        <Text style={styles.submitLabel}>{submitLabel}</Text>
      </Pressable>

      <CountryPickerModal
        visible={pickerOpen}
        initialSelection={countries}
        origin={origin}
        onClose={() => setPickerOpen(false)}
        onApply={applyCountries}
      />
    </View>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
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
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.inkMuted,
  },
  budgetBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputError: {
    borderColor: colors.danger,
  },
  budgetInput: {
    flex: 1,
    fontSize: 30,
    fontWeight: '800',
    color: colors.ink,
    paddingVertical: spacing.sm,
    fontVariant: ['tabular-nums'],
  },
  currency: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.inkFaint,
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
  segmented: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_TARGET + 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  segmentSelected: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentCode: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.inkMuted,
  },
  segmentCodeSelected: {
    color: colors.primary,
  },
  segmentCity: {
    fontSize: 12,
    color: colors.inkFaint,
  },
  segmentCitySelected: {
    color: colors.inkMuted,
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
  stepperActive: {
    borderColor: colors.primary,
  },
  stepperValue: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  nightsInput: {
    minWidth: 44,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    color: colors.ink,
    paddingVertical: spacing.xs,
    fontVariant: ['tabular-nums'],
  },
  nightsUnit: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  submit: {
    minHeight: TOUCH_TARGET + 12,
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
  submitPressedSoft: {
    opacity: 0.8,
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TOUCH_TARGET + 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  mapButtonActive: {
    borderColor: colors.primary,
  },
  mapIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  mapIconActive: {
    backgroundColor: colors.primary,
  },
  mapText: {
    flex: 1,
    gap: 1,
  },
  mapTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
  mapSub: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  clearCountries: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  submitLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});

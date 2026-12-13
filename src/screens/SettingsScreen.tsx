import { useState, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronRight,
  FileText,
  Handshake,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  type LucideProps,
} from 'lucide-react-native';
import type { AirportCode } from '../types/deals';
import { isDealsApiConfigured } from '../config/api';
import {
  PARTNER_DISCLOSURE,
  PARTNER_DISCLOSURE_SHORT,
  PRIVACY_POLICY,
  TERMS_OF_USE,
  type LegalDocument,
} from '../content/legal';
import { formatHuf, ORIGIN_LABELS } from '../lib/format';
import { TRAVEL_STYLES, TRAVEL_STYLE_DESCRIPTIONS, TRAVEL_STYLE_LABELS } from '../lib/onboarding';
import { purchaseService, type PreviewReason, type PurchaseMode } from '../lib/payments/purchaseService';
import { clearSearchCache } from '../lib/storage/appStorage';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { useAppData } from '../state/AppDataContext';
import { Chip } from '../components/Chip';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { LegalModal } from '../components/LegalModal';

const ORIGINS = Object.keys(ORIGIN_LABELS) as AirportCode[];

interface SettingsScreenProps {
  /** Re-opens the onboarding sheet, pre-filled with the current answers. */
  onOpenOnboarding: () => void;
}

export function SettingsScreen({ onOpenOnboarding }: SettingsScreenProps) {
  const { preferences, setDefaultOrigin, setTravelStyle, resetPreferences, reloadUnlocked } = useAppData();
  const [legalDoc, setLegalDoc] = useState<LegalDocument | null>(null);
  const [busy, setBusy] = useState<'cache' | 'restore' | null>(null);
  const [restoreStatus, setRestoreStatus] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const isPreview = purchaseService.mode === 'preview';

  const confirmClearCache = () =>
    Alert.alert(
      'Gyorsítótár törlése',
      'A tárolt keresési eredmények törlődnek. A mentett utak és a feloldott útitervek megmaradnak.',
      [
        { text: 'Mégse', style: 'cancel' },
        {
          text: 'Törlés',
          style: 'destructive',
          onPress: async () => {
            setBusy('cache');
            try {
              await clearSearchCache();
              Alert.alert('Kész', 'A keresési gyorsítótár üres.');
            } catch {
              Alert.alert('Nem sikerült', 'Próbáld újra egy kicsit később.');
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const confirmResetPreferences = () =>
    Alert.alert(
      'Preferenciák visszaállítása',
      'Az indulási reptér, az utazási stílus és a keret alapértékre áll, és újra megjelenik a bevezető. A mentett utak és a vásárlások megmaradnak.',
      [
        { text: 'Mégse', style: 'cancel' },
        { text: 'Visszaállítás', style: 'destructive', onPress: resetPreferences },
      ],
    );

  const restore = async () => {
    setBusy('restore');
    setRestoreStatus(null);
    try {
      const result = await purchaseService.restorePurchases();
      if (result.status === 'error') {
        setRestoreStatus({ tone: 'error', text: result.message });
        Alert.alert('Nem sikerült a visszaállítás', result.message);
        return;
      }
      await reloadUnlocked();
      const { title, text } = describeRestore(result.mode, result.proActive, result.dealIds.length);
      setRestoreStatus({ tone: 'success', text });
      Alert.alert(title, text);
    } catch {
      const text = 'Váratlan hiba történt. Próbáld újra egy kicsit később.';
      setRestoreStatus({ tone: 'error', text });
      Alert.alert('Nem sikerült a visszaállítás', text);
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Beállítások
        </Text>

        <Section title="Utazási profil">
          <View style={styles.card}>
            <Text style={styles.hint}>
              Az „Ajánlott” sorrend ehhez igazodik.
              {preferences.lastBudgetHuf ? ` Szokásos keret: ${formatHuf(preferences.lastBudgetHuf)}.` : ''}
            </Text>
            <View style={styles.chips}>
              {TRAVEL_STYLES.map((style) => (
                <Chip
                  key={style}
                  label={TRAVEL_STYLE_LABELS[style]}
                  selected={preferences.travelStyle === style}
                  onPress={() => setTravelStyle(style)}
                />
              ))}
            </View>
            <Text style={styles.hint}>{TRAVEL_STYLE_DESCRIPTIONS[preferences.travelStyle]}</Text>
          </View>
          <Row icon={SlidersHorizontal} label="Preferenciák újrabeállítása" onPress={onOpenOnboarding} chevron />
          <Row icon={RefreshCcw} label="Preferenciák visszaállítása" onPress={confirmResetPreferences} />
        </Section>

        <Section title="Alapértelmezett indulás">
          <View style={styles.card}>
            <Text style={styles.hint}>Erről a reptérről indul minden új keresés.</Text>
            <View style={styles.chips}>
              {ORIGINS.map((code) => (
                <Chip
                  key={code}
                  label={`${ORIGIN_LABELS[code]} (${code})`}
                  selected={preferences.defaultOrigin === code}
                  onPress={() => setDefaultOrigin(code)}
                />
              ))}
            </View>
          </View>
        </Section>

        <Section title="Adatok">
          <View style={styles.card}>
            <View style={styles.statusRow}>
              <Text style={styles.rowLabel}>Adatforrás</Text>
              <DataSourceBadge isLive={isDealsApiConfigured} liveLabel="Élő árak" />
            </View>
            <Text style={styles.hint}>
              {isDealsApiConfigured
                ? 'A repjegyárak valós, friss adatok a szerverünkről (óránként frissülnek), és 1 órán át a készüléken tároljuk őket. Ha a szerver nem elérhető, becsült árakat mutatunk.'
                : 'Szerver nincs beállítva: az alkalmazás beépített, becsült árakkal működik.'}
            </Text>
          </View>
          <Row icon={Trash2} label="Keresési gyorsítótár törlése" onPress={confirmClearCache} loading={busy === 'cache'} />
        </Section>

        <Section title="Vásárlások">
          <View style={styles.card}>
            <View style={styles.statusRow}>
              <Text style={styles.rowLabel}>Fizetési mód</Text>
              <Text style={[styles.modeBadge, isPreview ? styles.modeBadgePreview : styles.modeBadgeStore]}>
                {isPreview ? 'Előnézet' : 'Áruház'}
              </Text>
            </View>
            <Text style={styles.hint}>{PREVIEW_HINTS[purchaseService.previewReason ?? 'store']}</Text>
          </View>
          <Row
            icon={RotateCcw}
            label="Vásárlások visszaállítása"
            onPress={restore}
            loading={busy === 'restore'}
            disabled={busy !== null}
          />
          {restoreStatus ? (
            <Text
              style={[styles.status, restoreStatus.tone === 'error' && styles.statusError]}
              accessibilityLiveRegion="polite"
            >
              {restoreStatus.text}
            </Text>
          ) : null}
        </Section>

        <Section title="Jogi információk">
          <Row icon={ShieldCheck} label={PRIVACY_POLICY.title} onPress={() => setLegalDoc(PRIVACY_POLICY)} chevron />
          <Row icon={FileText} label={TERMS_OF_USE.title} onPress={() => setLegalDoc(TERMS_OF_USE)} chevron />
          <Row icon={Handshake} label={PARTNER_DISCLOSURE.title} onPress={() => setLegalDoc(PARTNER_DISCLOSURE)} chevron />
          <Text style={styles.disclosure}>{PARTNER_DISCLOSURE_SHORT}</Text>
        </Section>
      </ScrollView>

      <LegalModal document={legalDoc} onClose={() => setLegalDoc(null)} />
    </SafeAreaView>
  );
}

const PREVIEW_HINTS: Record<NonNullable<PreviewReason> | 'store', string> = {
  store: `Az útitervek ára ${formatHuf(purchaseService.priceHuf)}, a fizetés az App Store-on vagy a Google Playen keresztül történik.`,
  'sdk-missing': 'Előnézeti mód: a fizetés még nincs bekötve, az útitervek ingyen feloldhatók. Nem történik terhelés.',
  'key-missing': 'Előnézeti mód: a fizetési szolgáltató nincs beállítva, az útitervek ingyen feloldhatók.',
  'init-failed': 'Előnézeti mód: ebben a környezetben (pl. Expo Go) nem érhető el az áruházi fizetés, az útitervek ingyen feloldhatók.',
};

function describeRestore(mode: PurchaseMode, proActive: boolean, count: number): { title: string; text: string } {
  const unlockedText =
    count > 0 ? `${count} feloldott útiterv érhető el a Mentett fülön.` : 'Ezen a készüléken még nincs feloldott útiterv.';
  if (mode === 'preview') {
    return { title: 'Előnézeti mód', text: `Nincs áruházi fiók csatlakoztatva. ${unlockedText}` };
  }
  if (proActive) {
    return { title: 'Vásárlások visszaállítva', text: 'A Pro hozzáférésed aktív: minden útiterv feloldható.' };
  }
  return { title: 'Vásárlások visszaállítva', text: unlockedText };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

interface RowProps {
  icon: ComponentType<LucideProps>;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  chevron?: boolean;
}

function Row({ icon: Icon, label, onPress, loading, disabled, chevron }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Icon size={20} color={colors.primary} />
      <Text style={styles.rowText}>{label}</Text>
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : chevron ? (
        <ChevronRight size={20} color={colors.inkFaint} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.ink,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.inkMuted,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  hint: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkMuted,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TOUCH_TARGET + 12,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  disclosure: {
    paddingHorizontal: spacing.xs,
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkFaint,
  },
  modeBadge: {
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    fontSize: 12,
    fontWeight: '700',
  },
  modeBadgePreview: {
    color: colors.inkMuted,
    backgroundColor: colors.surfaceMuted,
  },
  modeBadgeStore: {
    color: colors.primary,
    backgroundColor: colors.surfaceMuted,
  },
  status: {
    paddingHorizontal: spacing.xs,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
  },
  statusError: {
    color: colors.danger,
  },
  rowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  rowText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
});

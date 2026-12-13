import { useState, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, FileText, Handshake, RotateCcw, ShieldCheck, Trash2, type LucideProps } from 'lucide-react-native';
import type { AirportCode } from '../types/deals';
import { isApiConfigured } from '../config/api';
import {
  PARTNER_DISCLOSURE,
  PARTNER_DISCLOSURE_SHORT,
  PRIVACY_POLICY,
  TERMS_OF_USE,
  type LegalDocument,
} from '../content/legal';
import { ORIGIN_LABELS } from '../lib/format';
import { purchaseService } from '../lib/payments/purchaseService';
import { clearSearchCache } from '../lib/storage/appStorage';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { useAppData } from '../state/AppDataContext';
import { Chip } from '../components/Chip';
import { DataSourceBadge } from '../components/DataSourceBadge';
import { LegalModal } from '../components/LegalModal';

const ORIGINS = Object.keys(ORIGIN_LABELS) as AirportCode[];

export function SettingsScreen() {
  const { preferences, setDefaultOrigin, reloadUnlocked } = useAppData();
  const [legalDoc, setLegalDoc] = useState<LegalDocument | null>(null);
  const [busy, setBusy] = useState<'cache' | 'restore' | null>(null);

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

  const restore = async () => {
    setBusy('restore');
    try {
      const { dealIds } = await purchaseService.restorePurchases();
      await reloadUnlocked();
      Alert.alert(
        'Vásárlások visszaállítva',
        dealIds.length > 0
          ? `${dealIds.length} feloldott útiterv érhető el a Mentett fülön.`
          : 'Ezen a készüléken még nincs feloldott útiterv.',
      );
    } catch {
      Alert.alert('Nem sikerült', 'Ellenőrizd az internetkapcsolatot, és próbáld újra.');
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
              <DataSourceBadge isLive={isApiConfigured} />
            </View>
            <Text style={styles.hint}>
              {isApiConfigured
                ? 'Az árak a szerverünkről érkeznek, és 1 órán át a készüléken tároljuk őket. Ha a szerver nem elérhető, becsült árakat mutatunk.'
                : 'Szerver nincs beállítva: az alkalmazás beépített, becsült árakkal működik.'}
            </Text>
          </View>
          <Row icon={Trash2} label="Keresési gyorsítótár törlése" onPress={confirmClearCache} loading={busy === 'cache'} />
        </Section>

        <Section title="Vásárlások">
          <Row
            icon={RotateCcw}
            label="Vásárlások visszaállítása"
            onPress={restore}
            loading={busy === 'restore'}
            disabled={busy !== null}
          />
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

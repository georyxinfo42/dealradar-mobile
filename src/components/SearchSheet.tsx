import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import type { DealSearchInput } from '../types/deals';
import { colors, radius, spacing, TOUCH_TARGET } from '../lib/theme';
import { SearchForm } from './SearchForm';

interface SearchSheetProps {
  visible: boolean;
  initialValue: DealSearchInput;
  onClose: () => void;
  onSubmit: (input: DealSearchInput) => void;
}

/** Bottom sheet for refining a search from the results list. */
export function SearchSheet({ visible, initialValue, onClose, onSubmit }: SearchSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Modals render in their own native window, so they need their own inset provider. */}
      <SafeAreaProvider>
        <SheetBody initialValue={initialValue} onClose={onClose} onSubmit={onSubmit} />
      </SafeAreaProvider>
    </Modal>
  );
}

function SheetBody({ initialValue, onClose, onSubmit }: Omit<SearchSheetProps, 'visible'>) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Bezárás"
      >
        <View style={styles.backdrop} />
      </Pressable>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheet, { marginTop: insets.top + spacing.xxl }]}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Keresés módosítása
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Bezárás"
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
          >
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        >
          <SearchForm initialValue={initialValue} submitLabel="Mutasd az ajánlatokat" onSubmit={onSubmit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
  },
  sheet: {
    maxHeight: '100%',
    flexShrink: 1,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.background,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    marginTop: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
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
    padding: spacing.lg,
  },
});

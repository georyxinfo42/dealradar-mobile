import { ScrollView, StyleSheet, View } from 'react-native';
import { ArrowUpDown } from 'lucide-react-native';
import { SORT_LABELS, type DealSort } from '../lib/sortDeals';
import { colors, spacing } from '../lib/theme';
import { Chip } from './Chip';

const SORTS = Object.keys(SORT_LABELS) as DealSort[];

interface SortBarProps {
  value: DealSort;
  onChange: (sort: DealSort) => void;
}

export function SortBar({ value, onChange }: SortBarProps) {
  return (
    <View style={styles.row} accessibilityLabel="Rendezés">
      <ArrowUpDown size={16} color={colors.inkFaint} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {SORTS.map((sort) => (
          <Chip key={sort} label={SORT_LABELS[sort]} selected={value === sort} onPress={() => onChange(sort)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chips: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
});

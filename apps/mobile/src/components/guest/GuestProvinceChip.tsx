import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { radius } from '../../theme/radius';
import { Text } from '../ui/Text';

export interface GuestProvinceChipProps {
  label: string;
  detecting?: boolean;
  onPress: () => void;
}

/** Compact teal chip under guest Home / Tournaments titles. */
export function GuestProvinceChip({
  label,
  detecting = false,
  onPress,
}: GuestProvinceChipProps): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      disabled={detecting}
      accessibilityRole="button"
      accessibilityLabel={detecting ? 'Finding your province' : `Province filter: ${label}`}
      style={styles.chip}
      className="active:opacity-90"
    >
      <View style={styles.row}>
        <Text style={styles.text}>{detecting ? '📍 Finding your province…' : `📍 ${label} ▾`}</Text>
        {detecting ? <ActivityIndicator size="small" color="#00858A" /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    height: 32,
    borderRadius: radius,
    backgroundColor: '#DFF6F6',
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    fontSize: 14,
    color: '#00858A',
    fontFamily: 'Montserrat_600SemiBold',
  },
});

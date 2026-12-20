import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { Text } from '@acc/ui';
import { colors } from '../../../theme/colors';

/** Play Control bowler field width — header spacer must match exactly. */
export const BOWLER_PLAY_CONTROL_DROPDOWN_W = 148;

export interface CreaseFieldProps {
  accessibilityLabel: string;
  displayName: string;
  /** Opens the hosted picker dialog (Select Batsman / Next Bowler). */
  onPress: () => void;
  /** False: display-only (e.g. non-striker who has already faced a ball). */
  changeAllowed?: boolean;
  /** Fixed width; omitted fills the row. */
  width?: number;
}

/** Play Control striker / non-striker / bowler field. */
export function CreaseField({
  accessibilityLabel,
  displayName,
  onPress,
  changeAllowed = true,
  width,
}: CreaseFieldProps): React.ReactElement {
  return (
    <View
      className={width == null ? 'min-w-0 flex-1' : 'min-w-0 shrink-0'}
      style={width == null ? undefined : { width }}
    >
      <Pressable
        onPress={changeAllowed ? onPress : undefined}
        disabled={!changeAllowed}
        accessibilityRole="button"
        accessibilityState={{ disabled: !changeAllowed }}
        accessibilityLabel={accessibilityLabel}
        className={`min-h-[28px] w-full min-w-0 flex-row items-center justify-between gap-1 rounded border border-outline-variant bg-surface-container-lowest px-2 ${
          changeAllowed ? 'active:opacity-80' : 'opacity-90'
        }`}
      >
        <Text
          className="min-w-0 flex-1 font-sans-medium text-[12px] text-on-surface"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {displayName}
        </Text>
        {changeAllowed ? <Ionicons name="chevron-down" size={12} color={colors.textMuted} /> : null}
      </Pressable>
    </View>
  );
}

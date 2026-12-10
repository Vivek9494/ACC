import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { colors } from '@/theme/colors';

import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type MoreOptionsAction =
  | 'END_INNINGS'
  | 'PENALTY'
  | 'CHANGE_TARGET'
  | 'CHANGE_OVERS'
  | 'SHORT_RUN';

export interface MoreOptionsModalProps {
  visible: boolean;
  onCancel: () => void;
  onSelect: (action: MoreOptionsAction) => void;
}

const ROWS: readonly { action: MoreOptionsAction; label: string; icon: IoniconName }[] = [
  { action: 'SHORT_RUN', label: 'Short Run', icon: 'git-compare-outline' },
  { action: 'END_INNINGS', label: 'End Inning', icon: 'flag-outline' },
  { action: 'PENALTY', label: 'Penalty 5', icon: 'warning-outline' },
  { action: 'CHANGE_TARGET', label: 'Change Target', icon: 'locate-outline' },
  { action: 'CHANGE_OVERS', label: 'Change Overs', icon: 'time-outline' },
] as const;

function OptionRow({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: IoniconName;
  onPress: () => void;
}): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-control border border-outline-variant px-3 py-3 active:bg-black/5"
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={22} color={FIELD_ORANGE} />
      <Text className="flex-1 font-sans-semibold text-base text-on-surface">{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/** Scorer "More" menu — innings admin actions (§12.2). */
export function MoreOptionsModal({
  visible,
  onCancel,
  onSelect,
}: MoreOptionsModalProps): React.ReactElement {
  return (
    <BottomSheet
      visible={visible}
      title="More Options"
      onClose={onCancel}
      footer={<Button label="Cancel" variant="outline" onPress={onCancel} className="h-11" />}
    >
      <View className="gap-2">
        {ROWS.map((row) => (
          <OptionRow
            key={row.action}
            label={row.label}
            icon={row.icon}
            onPress={() => onSelect(row.action)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

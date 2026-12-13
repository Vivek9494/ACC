import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';
import { colors } from '@/theme/colors';

import { GuestProvinceChip } from '../guest/GuestProvinceChip';
import { useGuestProvince } from '../../lib/guest-province-context';
import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { Text } from './Text';

export interface GuestHeaderProps {
  onProfilePress?: () => void;
}

/** Guest home header — same greeting row as signed-in dashboards, sign-in instead of ProfileMenu. */
export function GuestHeader({ onProfilePress }: GuestHeaderProps): React.ReactElement {
  const { preference, status, openPicker } = useGuestProvince();
  const detecting = status === 'detecting';
  const chipLabel =
    preference?.provinceId == null
      ? 'All provinces'
      : (preference.provinceName ?? 'Province');

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="body" className="font-sans text-on-surface-variant">
            Jay Swaminarayan,
          </Text>
          <Text variant="screenTitle" className="font-sans-bold text-primary">
            Guest
          </Text>
        </View>
        <Pressable
          onPress={onProfilePress}
          accessibilityRole="button"
          accessibilityLabel="Sign in or create account"
          className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface active:opacity-90"
          style={INPUT_SHADOW_STYLE}
        >
          <Ionicons name="person-circle-outline" size={28} color={colors.textMuted} />
        </Pressable>
      </View>
      <GuestProvinceChip
        label={chipLabel}
        detecting={detecting}
        onPress={() => openPicker(null)}
      />
    </View>
  );
}

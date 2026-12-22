import { Ionicons } from '@expo/vector-icons';
import { RegistrationStatus, type RegistrationStatus as RegistrationStatusType } from '@acc/types';
import { View } from 'react-native';
import { colors } from '@/theme/colors';

import { Text } from '@acc/ui';

/** Verification status pill — Pending / Verified / Declined. */
export function VerifyPlayerVerificationBadge({
  status,
  label,
}: {
  status: RegistrationStatusType;
  /** Overrides the default Pending / Verified / Declined wording. */
  label?: string;
}): React.ReactElement | null {
  if (status === RegistrationStatus.Confirmed) {
    return (
      <View
        className="flex-row items-center gap-1 self-start rounded-full bg-teal-100 px-2.5 py-1"
        accessibilityRole="text"
        accessibilityLabel={label ?? 'Verified'}
      >
        <Ionicons name="checkmark-circle" size={14} color={colors.teal} />
        <Text className="font-sans-semibold text-xs text-text">{label ?? 'Verified'}</Text>
      </View>
    );
  }

  if (status === RegistrationStatus.InWaitlist) {
    return (
      <View
        className="flex-row items-center gap-1 self-start rounded-full bg-primary-300/25 px-2.5 py-1"
        accessibilityRole="text"
        accessibilityLabel={label ?? 'Pending verification'}
      >
        <Ionicons name="time-outline" size={14} color={colors.primaryDark} />
        <Text className="font-sans-semibold text-xs text-primary-800">{label ?? 'Pending'}</Text>
      </View>
    );
  }

  if (status === RegistrationStatus.Declined) {
    return (
      <View
        className="flex-row items-center gap-1 self-start rounded-full bg-surface-container-high px-2.5 py-1"
        accessibilityRole="text"
        accessibilityLabel={label ?? 'Declined'}
      >
        <Ionicons name="close-circle" size={14} color={colors.secondaryDark} />
        <Text className="font-sans-semibold text-xs text-secondary-900">{label ?? 'Declined'}</Text>
      </View>
    );
  }

  return null;
}

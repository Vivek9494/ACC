import { View } from 'react-native';

import { Text } from './Text';

export type StatusPillVariant = 'ongoing' | 'upcoming' | 'completed' | 'live' | 'cancelled';

export interface StatusPillProps {
  variant: StatusPillVariant;
  label: string;
  className?: string;
}

/**
 * LIVE = solid orange; COMPLETED = solid teal; CANCELLED = solid muted navy;
 * UPCOMING = navy-tint.
 */
export function StatusPill({ variant, label, className }: StatusPillProps): React.ReactElement {
  if (variant === 'live') {
    return (
      <View
        className={`h-8 flex-row items-center gap-1 rounded-full bg-[#FF7A0F] px-3 ${className ?? ''}`.trim()}
      >
        <View className="h-2 w-2 rounded-full bg-white" />
        <Text
          variant="caption"
          className="font-sans-semibold text-[12px] tracking-wide text-white"
        >
          {label}
        </Text>
      </View>
    );
  }

  if (variant === 'completed') {
    return (
      <View
        className={`h-8 items-center justify-center rounded-full bg-[#01B4BA] px-3 ${className ?? ''}`.trim()}
      >
        <Text
          variant="caption"
          className="font-sans-semibold text-[12px] tracking-wide text-white"
        >
          {label}
        </Text>
      </View>
    );
  }

  if (variant === 'cancelled') {
    return (
      <View
        className={`h-8 items-center justify-center rounded-full bg-[#8FA6B8] px-3 ${className ?? ''}`.trim()}
      >
        <Text
          variant="caption"
          className="font-sans-semibold text-[12px] tracking-wide text-white"
        >
          {label}
        </Text>
      </View>
    );
  }

  return (
    <View
      className={`h-8 items-center justify-center rounded-full bg-[#E2EBF2] px-3 ${className ?? ''}`.trim()}
    >
      <Text
        variant="caption"
        className="font-sans-medium text-[12px] tracking-wide text-[#01406D]"
      >
        {label}
      </Text>
    </View>
  );
}

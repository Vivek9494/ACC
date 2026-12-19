import { StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';

import { Text } from '@acc/ui';

export type StatusPillVariant = 'ongoing' | 'upcoming' | 'completed' | 'live' | 'cancelled';

/** White-fill pill on light primary/secondary tint cards. */
export type StatusPillTintTone = 'primary' | 'secondary';

export interface StatusPillProps {
  variant: StatusPillVariant;
  label: string;
  className?: string;
  /**
   * White fill + tint text so the chip stays readable on light orange/teal
   * card surfaces (Home Upcoming alternating cards).
   */
  onTintTone?: StatusPillTintTone;
}

/**
 * LIVE = solid orange; COMPLETED = solid teal; CANCELLED = solid muted navy;
 * UPCOMING = navy-tint.
 */
export function StatusPill({
  variant,
  label,
  className,
  onTintTone,
}: StatusPillProps): React.ReactElement {
  if (onTintTone) {
    const textColor =
      onTintTone === 'secondary' ? palette.tealText : palette.orangeText;
    return (
      <View
        className={`h-8 items-center justify-center rounded-full px-3 ${className ?? ''}`.trim()}
        style={styles.onTintFill}
      >
        <Text
          variant="caption"
          className="font-sans-semibold text-[12px] tracking-wide"
          style={{ color: textColor }}
        >
          {label}
        </Text>
      </View>
    );
  }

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

const styles = StyleSheet.create({
  onTintFill: {
    backgroundColor: '#FFFFFF',
  },
});

import { StyleSheet, View } from 'react-native';

import { palette } from '@acc/theme';

import { Text } from '@acc/ui';

export type StatusPillVariant = 'ongoing' | 'upcoming' | 'completed' | 'live' | 'cancelled';

/** White-fill pill on light primary/secondary tint cards. */
export type StatusPillTintTone = 'primary' | 'secondary';

/**
 * Compact capsule shared by match-card meta badges (Home/Away + compact status pills):
 * hugs a `caption` semibold label with 10×4 padding.
 */
export const COMPACT_PILL_CLASS = 'items-center justify-center rounded-full px-2.5 py-1';

export interface StatusPillProps {
  variant: StatusPillVariant;
  label: string;
  className?: string;
  /**
   * White fill + tint text so the chip stays readable on light orange/teal
   * card surfaces (Home Upcoming alternating cards).
   */
  onTintTone?: StatusPillTintTone;
  /** Match the Home/Away badge size ({@link COMPACT_PILL_CLASS}) instead of the 32px pill. */
  compact?: boolean;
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
  compact = false,
}: StatusPillProps): React.ReactElement {
  const shell = compact ? COMPACT_PILL_CLASS : 'h-8 items-center justify-center rounded-full px-3';
  const shellClass = (fill: string): string => `${shell} ${fill} ${className ?? ''}`.trim();
  const labelClass = (weightAndColor: string): string =>
    compact
      ? `font-sans-semibold ${weightAndColor}`
      : `${weightAndColor} text-[12px] tracking-wide`;

  if (onTintTone) {
    const textColor = onTintTone === 'secondary' ? palette.tealText : palette.orangeText;
    return (
      <View className={shellClass('')} style={styles.onTintFill}>
        <Text
          variant="caption"
          className={labelClass('font-sans-semibold')}
          style={{ color: textColor }}
        >
          {label}
        </Text>
      </View>
    );
  }

  if (variant === 'live') {
    return (
      <View className={shellClass('flex-row gap-1 bg-[#FF7A0F]')}>
        <View
          className={
            compact ? 'h-1.5 w-1.5 rounded-full bg-white' : 'h-2 w-2 rounded-full bg-white'
          }
        />
        <Text variant="caption" className={labelClass('font-sans-semibold text-white')}>
          {label}
        </Text>
      </View>
    );
  }

  if (variant === 'completed') {
    return (
      <View className={shellClass('bg-[#01B4BA]')}>
        <Text variant="caption" className={labelClass('font-sans-semibold text-white')}>
          {label}
        </Text>
      </View>
    );
  }

  if (variant === 'cancelled') {
    return (
      <View className={shellClass('bg-[#8FA6B8]')}>
        <Text variant="caption" className={labelClass('font-sans-semibold text-white')}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <View className={shellClass('bg-[#E2EBF2]')}>
      <Text
        variant="caption"
        className={labelClass(compact ? 'text-[#01406D]' : 'font-sans-medium text-[#01406D]')}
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

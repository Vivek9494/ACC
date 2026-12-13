import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AccentGradientFill, PRIMARY_CHIP_GLOW } from './AccentGradientFill';
import { Text } from './Text';
import {
  PILL_TAB_CHIP_ACTIVE_CLASS,
  PILL_TAB_CHIP_INACTIVE_CLASS,
  PILL_TAB_CHIP_SHAPE_CLASS,
} from './PillTabBar';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  /** When set with {@link SegmentedControlProps.iconOnly}, replaces the text label. */
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedControlOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /** `sm` fits header rows; `md` for wider layouts. */
  size?: 'sm' | 'md';
  /** Render option icons instead of text labels (labels remain a11y names). */
  iconOnly?: boolean;
}

/**
 * Multi-way tab switch — same chip shape as {@link PillTabBar} / View Profile
 * (`rounded-control`, orange active / light inactive).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  size = 'sm',
  iconOnly = false,
}: SegmentedControlProps<T>): React.ReactElement {
  const sizePadding = iconOnly
    ? size === 'sm'
      ? 'px-2 py-1.5'
      : 'px-3 py-2'
    : size === 'sm'
      ? 'px-2.5 py-1.5'
      : 'px-4 py-2';
  /** sm → caption floor; md → secondary (tab chrome). */
  const labelSize = size === 'sm' ? 'text-caption' : 'text-sm';
  const segmentFlexClass = size === 'sm' ? 'shrink' : 'min-w-0 flex-1';

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className="max-w-full shrink flex-row gap-2"
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            className={`${PILL_TAB_CHIP_SHAPE_CLASS} ${sizePadding} ${segmentFlexClass} ${
              selected ? PILL_TAB_CHIP_ACTIVE_CLASS : PILL_TAB_CHIP_INACTIVE_CLASS
            }`}
            style={selected ? PRIMARY_CHIP_GLOW : undefined}
          >
            {selected ? <AccentGradientFill /> : null}
            {iconOnly && option.icon ? (
              option.icon
            ) : (
              <Text
                numberOfLines={1}
                className={`text-center font-sans-semibold ${labelSize} ${
                  selected ? 'text-[#FFFFFF]' : 'text-[#4F7393]'
                }`}
              >
                {option.label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

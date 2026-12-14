import { Pressable, ScrollView, View } from 'react-native';

import { AccentGradientFill, PRIMARY_CHIP_GLOW } from './AccentGradientFill';
import { Text } from './Text';

export interface PillTabOption<T extends string> {
  value: T;
  label: string;
}

export interface PillTabBarProps<T extends string> {
  options: readonly PillTabOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  layout?: 'equal' | 'scroll';
}

/** Selected = orange gradient; unselected = white + border. */
export const PILL_TAB_CHIP_SHAPE_CLASS =
  'h-8 items-center justify-center overflow-hidden rounded-control active:opacity-80';
export const PILL_TAB_CHIP_PADDING_CLASS = 'px-3';
export const PILL_TAB_CHIP_BASE_CLASS = `${PILL_TAB_CHIP_SHAPE_CLASS} ${PILL_TAB_CHIP_PADDING_CLASS}`;
export const PILL_TAB_CHIP_ACTIVE_CLASS = '';
export const PILL_TAB_CHIP_INACTIVE_CLASS = 'border border-[#DCEBEE] bg-white';
export const PILL_TAB_LABEL_ACTIVE_CLASS =
  'text-center font-sans-semibold text-[13px] text-[#FFFFFF]';
export const PILL_TAB_LABEL_INACTIVE_CLASS =
  'text-center font-sans-medium text-[13px] text-[#4F7393]';

export function PillTabBar<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  layout = 'equal',
}: PillTabBarProps<T>): React.ReactElement {
  const pills = options.map((option) => {
    const active = value === option.value;
    const equal = layout === 'equal';
    return (
      <Pressable
        key={option.value}
        onPress={() => onChange(option.value)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        className={`${PILL_TAB_CHIP_BASE_CLASS} ${
          equal ? 'min-w-0 flex-1' : 'shrink-0'
        } ${active ? PILL_TAB_CHIP_ACTIVE_CLASS : PILL_TAB_CHIP_INACTIVE_CLASS}`}
        style={[
          equal ? { flex: 1, minWidth: 0 } : null,
          active ? PRIMARY_CHIP_GLOW : null,
        ]}
      >
        {active ? <AccentGradientFill /> : null}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={layout === 'equal'}
          minimumFontScale={0.8}
          className={active ? PILL_TAB_LABEL_ACTIVE_CLASS : PILL_TAB_LABEL_INACTIVE_CLASS}
        >
          {option.label}
        </Text>
      </Pressable>
    );
  });

  if (layout === 'scroll') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}
        style={{ flexGrow: 0 }}
        contentContainerClassName="flex-row items-center gap-2"
      >
        {pills}
      </ScrollView>
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className="w-full flex-row gap-2"
    >
      {pills}
    </View>
  );
}

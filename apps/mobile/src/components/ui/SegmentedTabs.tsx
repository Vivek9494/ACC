import { View } from 'react-native';

import { Button } from './Button';

export interface SegmentedTabOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedTabsProps<T extends string> {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

/**
 * Equal-width status tabs — same control as Fees Tracker Paid / Unpaid:
 * `Button` primary (active + glow) / outline (inactive), `gap-3`, full row width.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedTabsProps<T>): React.ReactElement {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className="w-full flex-row gap-3"
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <View key={option.value} className="min-w-0 flex-1 overflow-visible">
            <Button
              variant={selected ? 'primary' : 'outline'}
              label={option.label}
              fullWidth
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
            />
          </View>
        );
      })}
    </View>
  );
}

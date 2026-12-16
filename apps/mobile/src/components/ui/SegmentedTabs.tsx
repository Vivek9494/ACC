import { View } from 'react-native';

import { Button } from './Button';
import { MarqueeText } from './MarqueeText';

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
 * `Button` primary (active + glow) / outline (inactive), `gap-3` (12px), full row width.
 * Labels use {@link MarqueeText} so long team names stay single-line.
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
              fullWidth
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
            >
              <View style={{ zIndex: 1, minWidth: 0, maxWidth: '100%', paddingHorizontal: 4 }}>
                <MarqueeText
                  text={option.label}
                  align="center"
                  containerStyle={{ alignSelf: 'stretch', minWidth: 0 }}
                  style={{
                    fontFamily: 'Montserrat_600SemiBold',
                    fontSize: 15,
                    color: selected ? '#FFFFFF' : '#01406D',
                  }}
                />
              </View>
            </Button>
          </View>
        );
      })}
    </View>
  );
}

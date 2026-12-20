import { Ionicons } from '@expo/vector-icons';
import { colors } from '@acc/theme';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  /** Screen-reader name for the box (the visible label is a sibling, not its child). */
  accessibilityLabel: string;
  className?: string;
}

/** Small rounded checkbox with a separate label area. */
export function Checkbox({
  checked,
  onChange,
  children,
  accessibilityLabel,
  className,
}: CheckboxProps): React.ReactElement {
  return (
    <View className={`flex-row items-center gap-3 ${className ?? ''}`.trim()}>
      <Pressable
        onPress={() => onChange(!checked)}
        className={`h-5 w-5 shrink-0 items-center justify-center rounded-control border ${
          checked ? 'border-primary bg-primary' : 'border-stone-300 bg-surface'
        }`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel}
      >
        {checked ? <Ionicons name="checkmark" size={14} color={colors.text} /> : null}
      </Pressable>
      <View className="flex-1">{children}</View>
    </View>
  );
}

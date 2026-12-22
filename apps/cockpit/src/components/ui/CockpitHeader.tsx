import { Ionicons } from '@expo/vector-icons';
import { colors } from '@acc/theme';
import { Text, WHITE_ICON_SHADOW } from '@acc/ui';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, View } from 'react-native';

/** Cockpit page header: optional back arrow, optional title, trailing actions. */
export function CockpitHeader({
  onBack,
  leading,
  title,
  trailing,
}: {
  onBack?: () => void;
  /** Rendered right after the back arrow (e.g. the cockpit layout menu). */
  leading?: ReactNode;
  title?: string;
  trailing?: ReactNode;
}): ReactElement {
  return (
    <View className="flex-row items-center gap-2 px-4 py-1">
      {onBack ? (
        <Pressable
          onPress={onBack}
          className="h-10 w-10 shrink-0 items-center justify-center rounded-control active:bg-press"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <View
            className="h-10 w-10 items-center justify-center rounded-control border border-border bg-white"
            style={WHITE_ICON_SHADOW}
          >
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </View>
        </Pressable>
      ) : null}
      {leading}
      <Text variant="screenTitle" numberOfLines={1} className="min-w-0 flex-1 font-sans-bold text-on-surface">
        {title ?? ''}
      </Text>
      {trailing ? <View className="shrink-0 flex-row items-center gap-2">{trailing}</View> : null}
    </View>
  );
}

import { Ionicons } from '@expo/vector-icons';
import { colors } from '@acc/theme';
import { createContext, useContext } from 'react';
import type { ViewStyle } from 'react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@acc/ui';

/** Matches `h-7` panel chrome — scroll bodies pin below this. */
export const COCKPIT_PANEL_HEADER_PX = 28;

/**
 * Set by the cockpit grid cell: the card fills the cell, `onClose` adds a × to closable
 * cards, and content-sized cards report their natural height through `onMeasure`.
 */
export const CockpitCardContext = createContext<{
  onClose?: () => void;
  onMeasure?: (px: number) => void;
} | null>(null);

/** Outer border (top + bottom) around header + body. */
const PANEL_BORDER_PX = 2;

function CloseCardButton({ title, onClose }: { title: string; onClose: () => void }): React.ReactElement {
  return (
    <Pressable
      onPress={onClose}
      className="-mr-1 h-6 w-6 shrink-0 items-center justify-center rounded-control active:bg-press web:hover:bg-press"
      accessibilityRole="button"
      accessibilityLabel={`Hide ${title}`}
    >
      <Ionicons name="close" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export function CockpitPanel({
  title,
  live,
  badge,
  headerTrailing,
  children,
  bodyNoPad,
  /** Content-sized panel (left stack). Does not stretch to fill the grid cell. */
  fitContent,
  /**
   * Scroll/fill body is absolutely positioned under the header so intrinsic
   * content cannot grow the grid row (Ball by Ball / Main Scoreboard).
   */
  bodyAbsolute,
  dense,
  style,
}: {
  title: string;
  live?: boolean;
  badge?: string;
  /** Optional control on the header row (right side, before badge). */
  headerTrailing?: React.ReactNode;
  children: React.ReactNode;
  bodyNoPad?: boolean;
  fitContent?: boolean;
  bodyAbsolute?: boolean;
  /** Tighter body padding for short windows. */
  dense?: boolean;
  style?: object;
}): React.ReactElement {
  const card = useContext(CockpitCardContext);
  /** In a fixed-size grid cell, content-sized panels fill it and scroll instead. */
  const scrollBody = fitContent && card != null;
  const rootStyle: ViewStyle =
    fitContent && !scrollBody
      ? { flexGrow: 0, flexShrink: 0, alignSelf: 'stretch', minWidth: 0, maxWidth: '100%' }
      : { flex: 1, height: '100%', minWidth: 0, maxWidth: '100%' };

  const bodyStyle: ViewStyle = bodyAbsolute
    ? {
        position: 'absolute',
        top: COCKPIT_PANEL_HEADER_PX,
        left: 0,
        right: 0,
        bottom: 0,
      }
    : { flex: 1, minHeight: 0 };
  const bodyClass = `min-h-0 ${bodyNoPad ? '' : dense ? 'px-2.5 py-1.5' : 'p-2.5'}`;

  return (
    <View
      className="min-h-0 min-w-0 overflow-hidden rounded-control border border-outline-variant bg-surface"
      style={[{ position: 'relative' }, rootStyle, style]}
    >
      <View className="h-7 flex-row items-center gap-2 border-b border-outline-variant bg-surface-container-low px-2.5">
        <View className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-primary' : 'bg-stone-400'}`} />
        <Text className="font-sans-semibold text-caption uppercase tracking-wider text-on-surface-variant">
          {title}
        </Text>
        <View className="flex-1" />
        {headerTrailing ? <View className="shrink-0">{headerTrailing}</View> : null}
        {badge ? (
          <Text className="rounded border border-secondary-200 bg-secondary-50 px-1.5 py-0.5 font-sans-bold text-caption uppercase tracking-wide text-secondary">
            {badge}
          </Text>
        ) : null}
        {card?.onClose ? <CloseCardButton title={title} onClose={card.onClose} /> : null}
      </View>
      {scrollBody ? (
        <ScrollView
          style={bodyStyle}
          contentContainerClassName={bodyClass}
          onContentSizeChange={(_w, h) =>
            card?.onMeasure?.(Math.ceil(h) + COCKPIT_PANEL_HEADER_PX + PANEL_BORDER_PX)
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View className={bodyClass} style={bodyStyle}>
          {children}
        </View>
      )}
    </View>
  );
}

export function CockpitStubSlot({
  title,
  note,
}: {
  title: string;
  note: string;
}): React.ReactElement {
  const card = useContext(CockpitCardContext);
  return (
    <View className="min-h-[88px] flex-1 items-center justify-center gap-1.5 rounded-control border border-dashed border-outline-variant bg-surface-container-low px-3 py-2">
      {card?.onClose ? (
        <View className="absolute right-2 top-1">
          <CloseCardButton title={title} onClose={card.onClose} />
        </View>
      ) : null}
      <Text className="rounded border border-stone-400 bg-surface px-1.5 py-0.5 font-sans-bold text-[8px] uppercase tracking-wide text-on-surface-variant">
        coming soon
      </Text>
      <Text className="font-sans-bold text-caption uppercase tracking-wide text-on-surface-variant">
        {title}
      </Text>
      <Text className="text-center font-sans text-caption text-on-surface-variant">{note}</Text>
    </View>
  );
}

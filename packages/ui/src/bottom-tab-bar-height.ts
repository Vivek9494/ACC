import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Top padding above the tab icon row. */
export const BOTTOM_TAB_BAR_PADDING_TOP = 8;
/** Active tab pill row height (`minHeight` on the peach chip). */
export const BOTTOM_TAB_BAR_ROW_HEIGHT = 52;
/** Minimum bottom padding when the safe-area inset is 0 (e.g. iPhone SE). */
export const BOTTOM_TAB_BAR_PADDING_BOTTOM_MIN = 8;

/** Total bottom tab bar height for the current safe-area inset. */
export function useBottomTabBarHeight(): number {
  const insets = useSafeAreaInsets();
  return (
    BOTTOM_TAB_BAR_PADDING_TOP +
    BOTTOM_TAB_BAR_ROW_HEIGHT +
    Math.max(insets.bottom, BOTTOM_TAB_BAR_PADDING_BOTTOM_MIN)
  );
}

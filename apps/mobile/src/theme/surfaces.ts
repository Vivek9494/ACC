import { StyleSheet } from 'react-native';

import { INPUT_SHADOW_STYLE } from '../components/ui/fieldStyles';
import { palette } from './colors';
import { radius } from './radius';

/**
 * Soft orange “duty / highlight” card surface — shared by default
 * {@link ActionCard} (non-urgent, non-gradient) and Match Detail Playing 11.
 *
 * StyleSheet (not dynamic NativeWind class strings) so fill/border always apply.
 *
 * - fill: `palette.orangeTint` → #FFEEDF
 * - stroke: `palette.orangeBorder` → #FFD2AE
 * - radius: {@link radius} (15)
 */
export const HIGHLIGHT_CARD_SHELL_STYLE = {
  ...INPUT_SHADOW_STYLE,
  backgroundColor: palette.orangeTint,
  borderColor: palette.orangeBorder,
  borderWidth: 1,
  borderRadius: radius,
} as const;

/** Title colour on highlight surface — `palette.orangeText` → #C85A00. */
export const HIGHLIGHT_CARD_TITLE_STYLE = {
  color: palette.orangeText,
} as const;

/** Title NativeWind classes (when used as a static `className` literal). */
export const HIGHLIGHT_CARD_TITLE_CLASS =
  'font-sans-semibold text-lg text-on-primary-container';

export const HIGHLIGHT_CARD_DIVIDER_STYLE = {
  borderBottomWidth: StyleSheet.hairlineWidth,
  borderBottomColor: palette.orangeBorder,
} as const;

/** @deprecated Prefer {@link HIGHLIGHT_CARD_SHELL_STYLE}. */
export const HIGHLIGHT_CARD_SURFACE_CLASS =
  'rounded-control border border-primary-200 bg-primary-container';

/** @deprecated Prefer {@link HIGHLIGHT_CARD_DIVIDER_STYLE}. */
export const HIGHLIGHT_CARD_DIVIDER_CLASS = 'border-primary-200';

export const HIGHLIGHT_CARD_ELEVATION_STYLE = INPUT_SHADOW_STYLE;

export const HIGHLIGHT_CARD_RADIUS = radius;

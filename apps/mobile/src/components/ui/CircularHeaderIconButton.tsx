import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import {
  AccentGradientFill,
  PRIMARY_GLOW,
  PRIMARY_GLOW_COMPACT,
  PRIMARY_GLOW_FILL,
  PRIMARY_GLOW_PRESSED,
} from './AccentGradientFill';
import {
  HEADER_PROFILE_AVATAR_ICON_SIZE,
  HEADER_PROFILE_AVATAR_SIZE_CLASS,
} from './fieldStyles';
import { radius } from '../../theme/radius';

export type CircularHeaderIconButtonSize = 'default' | 'profileAvatar';
export type CircularHeaderIconButtonShape = 'circle' | 'pill' | 'square';

const CIRCLE_SIZE_CLASS: Record<CircularHeaderIconButtonSize, string> = {
  default: 'h-[52px] w-[52px]',
  profileAvatar: HEADER_PROFILE_AVATAR_SIZE_CLASS,
};

const DEFAULT_ICON_SIZE: Record<CircularHeaderIconButtonSize, number> = {
  default: 24,
  profileAvatar: HEADER_PROFILE_AVATAR_ICON_SIZE,
};

/** Visible pill size is 40pt tall; hitSlop keeps the tap target ≥ 44pt. */
const PILL_HIT_SLOP = { top: 2, bottom: 2 } as const;

/** Matches standard CTA height; uses `rounded-control` (15px). */
const SQUARE_SIZE_CLASS = 'h-[44px] w-[44px]';

export interface CircularHeaderIconButtonProps extends Omit<PressableProps, 'children'> {
  icon: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  /** `profileAvatar` matches {@link ProfileMenu} circle diameter and glyph weight. */
  size?: CircularHeaderIconButtonSize;
  /** `pill` / `square` for list headers; default stays circular. */
  shape?: CircularHeaderIconButtonShape;
  iconSize?: number;
  className?: string;
}

/** Primary orange circular / pill / square header action — edit, add, etc. */
export function CircularHeaderIconButton({
  icon,
  accessibilityLabel,
  size = 'default',
  shape = 'circle',
  iconSize,
  className,
  style,
  hitSlop,
  ...props
}: CircularHeaderIconButtonProps): React.ReactElement {
  const resolvedIconSize = iconSize ?? DEFAULT_ICON_SIZE[size];
  const addIcon = icon === 'add';
  const glyphSize = addIcon ? 22 : resolvedIconSize;

  if (shape === 'square') {
    const squareClass = [
      `${SQUARE_SIZE_CLASS} items-center justify-center rounded-control`,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        className={squareClass}
        hitSlop={hitSlop}
        style={(state) => {
          const extra = typeof style === 'function' ? style(state) : style;
          const pressed = state.pressed;
          return [
            { backgroundColor: PRIMARY_GLOW_FILL },
            pressed
              ? [PRIMARY_GLOW_PRESSED, { transform: [{ scale: 0.98 }] }]
              : PRIMARY_GLOW,
            extra,
          ];
        }}
        {...props}
      >
        {({ pressed }) => (
          <>
            <View pointerEvents="none" style={styles.squareGradientClip}>
              <AccentGradientFill pressed={pressed} />
            </View>
            <Ionicons name={icon} size={glyphSize} color="#FFFFFF" style={styles.glyph} />
          </>
        )}
      </Pressable>
    );
  }

  const sizeClass = shape === 'pill' ? 'h-10 w-16' : CIRCLE_SIZE_CLASS[size];
  const mergedClassName = [
    `${sizeClass} items-center justify-center overflow-hidden rounded-full active:opacity-90`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={mergedClassName}
      hitSlop={hitSlop ?? (shape === 'pill' ? PILL_HIT_SLOP : undefined)}
      style={(state) => {
        const extra = typeof style === 'function' ? style(state) : style;
        return [PRIMARY_GLOW_COMPACT, extra];
      }}
      {...props}
    >
      <AccentGradientFill />
      <Ionicons name={icon} size={glyphSize} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  squareGradientClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
    overflow: 'hidden',
  },
  glyph: {
    zIndex: 1,
  },
});

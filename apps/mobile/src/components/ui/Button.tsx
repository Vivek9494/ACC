import { Ionicons } from '@expo/vector-icons';
import { forwardRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  AccentGradientFill,
  ACCENT_GRADIENT,
  DESTRUCTIVE_GRADIENT,
  DESTRUCTIVE_GLOW,
  DESTRUCTIVE_GLOW_FILL,
  DESTRUCTIVE_GLOW_PRESSED,
  NAVY_GRADIENT,
  NAVY_GLOW,
  NAVY_GLOW_FILL,
  NAVY_GLOW_PRESSED,
  PRIMARY_GLOW,
  PRIMARY_GLOW_FILL,
  PRIMARY_GLOW_PRESSED,
  SECONDARY_GLOW,
  SECONDARY_GLOW_FILL,
  SECONDARY_GLOW_PRESSED,
  TEAL_GRADIENT,
  TERTIARY_SHADOW,
} from './AccentGradientFill';
import { Text } from './Text';
import { fonts } from '@acc/theme';
import { radius } from '../../theme/radius';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'destructive'
  | 'navy'
  | 'amber'
  | 'outline';
/** @deprecated All buttons use the standard 44px height; this prop is ignored. */
export type ButtonSize = 'sm' | 'md' | 'lg';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type ResolvedVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'navy';

const VARIANT_SPINNER: Record<ResolvedVariant, string> = {
  primary: '#FFFFFF',
  secondary: '#FFFFFF',
  tertiary: '#01406D',
  destructive: '#FFFFFF',
  navy: '#FFFFFF',
};

/** Disabled primary uses tertiary-style chrome; spinner stays navy when flat-white. */
function spinnerColor(resolved: ResolvedVariant, disabledFlatWhite: boolean): string {
  if (disabledFlatWhite) {
    return '#01406D';
  }
  return VARIANT_SPINNER[resolved];
}

function resolveVariant(variant: ButtonVariant): ResolvedVariant {
  if (variant === 'amber') return 'primary';
  if (variant === 'outline') return 'tertiary';
  return variant;
}

export interface ButtonProps extends PressableProps {
  variant?: ButtonVariant;
  /** @deprecated Ignored — all CTAs use the MoM reference height (44). */
  size?: ButtonSize;
  loading?: boolean;
  label?: string;
  /** Optional leading Ionicons glyph (18px). */
  icon?: IoniconName;
  /** Optional leading emoji / custom node (keeps its own colours). */
  iconNode?: ReactNode;
  fullWidth?: boolean;
  className?: string;
  textClassName?: string;
  children?: ReactNode;
}

function stripSizingOverrides(className?: string): string {
  if (!className) return '';
  return className
    .replace(/\brounded-[\w[\]-]+\b/g, '')
    .replace(/\bh-\[[^\]]+\]\b/g, '')
    .replace(/\bmin-h-\[[^\]]+\]\b/g, '')
    .replace(/\bh-\d+\b/g, '')
    .replace(/\bmin-h-\d+\b/g, '')
    .replace(/\bpx-\d+\b/g, '')
    .replace(/\bpx-\[[^\]]+\]\b/g, '')
    .replace(/\spy-\d+\b/g, '')
    .replace(/\spy-\[[^\]]+\]\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function callerSetsBackground(style: ButtonProps['style']): boolean {
  if (style == null || typeof style === 'function') return false;
  return StyleSheet.flatten(style)?.backgroundColor != null;
}

/** Disabled label colour only — typography stays identical to enabled. */
function disabledLabelColor(resolved: ResolvedVariant, disabledIdle: boolean): string {
  if (!disabledIdle) {
    return resolved === 'tertiary' ? '#01406D' : '#FFFFFF';
  }
  switch (resolved) {
    case 'tertiary':
      return '#8FA6B8';
    case 'destructive':
      return 'rgba(255,255,255,0.95)';
    default:
      return 'rgba(255,255,255,0.9)';
  }
}

/**
 * App-wide CTA — one size for every variant (MoM reference):
 * height 44, radius 15, px 20, Montserrat SemiBold 15.
 */
export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    variant = 'primary',
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- deprecated prop, kept out of `...props`
    size: _size,
    loading = false,
    label,
    icon,
    iconNode,
    fullWidth = false,
    className,
    textClassName,
    children,
    disabled,
    accessibilityLabel,
    style,
    ...props
  },
  ref,
) {
  const resolved = resolveVariant(variant);
  const isDisabled = Boolean(disabled || loading);
  const orange = resolved === 'primary';
  const teal = resolved === 'secondary';
  const tertiary = resolved === 'tertiary';
  const destructive = resolved === 'destructive';
  const navy = resolved === 'navy';
  const gradientVariant = orange || teal || destructive || navy;

  // Tertiary/outline fill must live in className: NativeWind can drop style()-only
  // backgrounds, and unlike primary/secondary there is no gradient overlay to cover it.
  const pressableClass = [
    'h-[44px] min-h-[44px] flex-row items-center justify-center px-5',
    fullWidth ? 'w-full' : '',
    stripSizingOverrides(className),
    'rounded-control',
    tertiary ? 'border border-[#DCEBEE] bg-[#FFFFFF]' : '',
  ]
    .filter(Boolean)
    .join(' ');

  /**
   * Same typography in every state — only `color` changes when disabled.
   * Do not use adjustsFontSizeToFit: in a tight footer it shrinks the label
   * (tiny / off-centre "Confirm Wicket" on Retired).
   */
  const labelColor = disabledLabelColor(resolved, isDisabled && !loading);
  const labelStyle = {
    fontFamily: fonts.rn.semibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0,
    textAlign: 'center' as const,
    color: labelColor,
  };

  // Disabled gradient variants have no glow layer; NativeWind can drop
  // style()-only fills, so paint fill as an absolute plate (caller bg wins).
  const disabledFill: ViewStyle | null = callerSetsBackground(style)
    ? null
    : orange
      ? { backgroundColor: '#FFD2AE' }
      : teal
        ? { backgroundColor: '#A8E3E5' }
        : destructive
          ? { backgroundColor: '#F3A9AC' }
          : navy
            ? { backgroundColor: '#B4C9DA' }
            : null;

  const iconColor = tertiary
    ? isDisabled && !loading
      ? '#8FA6B8'
      : '#01406D'
    : labelColor;

  return (
    <Pressable
      ref={ref}
      {...props}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={pressableClass}
      style={(state) => {
        const extra: StyleProp<ViewStyle> =
          typeof style === 'function' ? style(state) : style;
        const flatExtra = extra != null ? StyleSheet.flatten(extra) : undefined;
        /** Caller `style.backgroundColor` must win over variant disabled/glow fills. */
        const extraBg = flatExtra?.backgroundColor;
        const pressed = state.pressed && !isDisabled;
        return [
          orange && isDisabled && !loading && extraBg == null
            ? { backgroundColor: '#FFD2AE' }
            : null,
          teal && isDisabled && !loading && extraBg == null
            ? { backgroundColor: '#A8E3E5' }
            : null,
          destructive && isDisabled && !loading && extraBg == null
            ? { backgroundColor: '#F3A9AC' }
            : null,
          navy && isDisabled && !loading && extraBg == null
            ? { backgroundColor: '#B4C9DA' }
            : null,
          tertiary && isDisabled && !loading
            ? { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCEBEE' }
            : null,
          tertiary && !isDisabled
            ? {
                backgroundColor: pressed ? '#F2FAFB' : '#FFFFFF',
                borderWidth: 1,
                borderColor: '#DCEBEE',
              }
            : null,
          orange && !isDisabled && extraBg == null
            ? { backgroundColor: PRIMARY_GLOW_FILL }
            : null,
          teal && !isDisabled && extraBg == null
            ? { backgroundColor: SECONDARY_GLOW_FILL }
            : null,
          destructive && !isDisabled && extraBg == null
            ? { backgroundColor: DESTRUCTIVE_GLOW_FILL }
            : null,
          navy && !isDisabled && extraBg == null ? { backgroundColor: NAVY_GLOW_FILL } : null,
          orange && !isDisabled
            ? pressed
              ? [PRIMARY_GLOW_PRESSED, { transform: [{ scale: 0.98 }] }]
              : PRIMARY_GLOW
            : null,
          teal && !isDisabled
            ? pressed
              ? [SECONDARY_GLOW_PRESSED, { transform: [{ scale: 0.98 }] }]
              : SECONDARY_GLOW
            : null,
          destructive && !isDisabled
            ? pressed
              ? [DESTRUCTIVE_GLOW_PRESSED, { transform: [{ scale: 0.98 }] }]
              : DESTRUCTIVE_GLOW
            : null,
          navy && !isDisabled
            ? pressed
              ? [NAVY_GLOW_PRESSED, { transform: [{ scale: 0.98 }] }]
              : NAVY_GLOW
            : null,
          tertiary && !isDisabled
            ? pressed
              ? [{ transform: [{ scale: 0.98 }] }]
              : TERTIARY_SHADOW
            : null,
          extra,
        ];
      }}
    >
      {({ pressed }) => (
        <>
          {tertiary ? (
            <View
              pointerEvents="none"
              style={[
                styles.gradientClip,
                {
                  backgroundColor: pressed && !isDisabled ? '#F2FAFB' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#DCEBEE',
                },
              ]}
            />
          ) : null}
          {gradientVariant && disabled && !loading && disabledFill ? (
            <View pointerEvents="none" style={[styles.gradientClip, disabledFill]} />
          ) : null}
          {gradientVariant && !(disabled && !loading) ? (
            <View pointerEvents="none" style={styles.gradientClip}>
              <AccentGradientFill
                pressed={pressed && !isDisabled}
                stops={
                  destructive
                    ? DESTRUCTIVE_GRADIENT
                    : teal
                      ? TEAL_GRADIENT
                      : navy
                        ? NAVY_GRADIENT
                        : ACCENT_GRADIENT
                }
              />
            </View>
          ) : null}
          {loading ? (
            <ActivityIndicator color={spinnerColor(resolved, false)} />
          ) : (
            children ?? (
              <View style={styles.labelRow}>
                {iconNode ? (
                  <View style={styles.iconSlot}>{iconNode}</View>
                ) : icon ? (
                  <Ionicons name={icon} size={18} color={iconColor} style={styles.iconGlyph} />
                ) : null}
                {label ? (
                  <Text
                    className={`font-sans-semibold ${textClassName ?? ''}`.trim()}
                    style={labelStyle}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                ) : null}
              </View>
            )
          )}
        </>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  gradientClip: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius,
    overflow: 'hidden',
  },
  labelRow: {
    zIndex: 1,
    // Do not use flex:1 — in a flex-row parent (e.g. list cards) that collapses
    // content-sized buttons to 0 width so numberOfLines={1} labels disappear.
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconSlot: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: {
    marginRight: 0,
  },
});

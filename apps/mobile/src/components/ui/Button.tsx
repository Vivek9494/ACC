import { forwardRef, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, type PressableProps, type View } from 'react-native';

import { colors } from '@/theme/colors';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'amber' | 'outline' | 'destructive' | 'tertiary';
export type ButtonSize = 'md' | 'lg';

const VARIANT_PRESSABLE: Record<ButtonVariant, string> = {
  primary: 'bg-primary active:bg-primary-600',
  secondary: 'bg-secondary active:bg-secondary-700',
  /** @deprecated Use `primary` — kept for call-site compat. */
  amber: 'bg-primary active:bg-primary-600',
  tertiary: 'bg-secondary active:bg-secondary-700',
  outline: 'border border-secondary bg-transparent active:bg-secondary-50',
  destructive: 'border border-secondary-700 bg-transparent active:bg-secondary-50',
};

const VARIANT_TEXT: Record<ButtonVariant, string> = {
  /** Dark on orange — white on #EA7317 fails AA (3.02:1). */
  primary: 'text-text',
  secondary: 'text-text-inverse',
  amber: 'text-text',
  tertiary: 'text-text-inverse',
  outline: 'text-secondary',
  destructive: 'text-secondary-800',
};

/** Spinner colour matches the label — white on primary orange fails AA. */
const VARIANT_SPINNER: Record<ButtonVariant, string> = {
  primary: colors.text,
  secondary: colors.textInverse,
  amber: colors.text,
  tertiary: colors.textInverse,
  outline: colors.secondary,
  destructive: colors.secondaryDark,
};

/** md floor is 44pt (`min-h-11`). lg is 56pt for auth / form CTAs. */
const SIZE_CLASS: Record<ButtonSize, string> = {
  md: 'min-h-11',
  lg: 'min-h-14',
};

function stripRadius(className?: string): string {
  if (!className) return '';
  return className.replace(/\brounded-[\w[\]-]+\b/g, '').replace(/\s+/g, ' ').trim();
}

export interface ButtonProps extends PressableProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the control. Label stays for the accessibility name. */
  loading?: boolean;
  /** Shorthand label; ignored when `children` is provided and `loading` is false. */
  label?: string;
  className?: string;
  textClassName?: string;
  children?: ReactNode;
}

/**
 * App-wide button wrapper. All variants share `rounded-control` (8px). Text uses the
 * shared Text component with `font-sans-semibold` + type-scale button (15) unless
 * overridden via `textClassName`.
 */
export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    label,
    className,
    textClassName,
    children,
    disabled,
    accessibilityLabel,
    ...props
  },
  ref,
) {
  const isDisabled = Boolean(disabled || loading);
  const pressableClass = [
    'flex-row items-center justify-center disabled:opacity-60',
    VARIANT_PRESSABLE[variant],
    SIZE_CLASS[size],
    stripRadius(className),
    'rounded-control',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Pressable
      ref={ref}
      {...props}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={pressableClass}
    >
      {loading ? (
        <ActivityIndicator color={VARIANT_SPINNER[variant]} />
      ) : (
        children ??
        (label ? (
          <Text
            variant="button"
            className={`font-sans-semibold ${VARIANT_TEXT[variant]} ${textClassName ?? ''}`.trim()}
          >
            {label}
          </Text>
        ) : null)
      )}
    </Pressable>
  );
});

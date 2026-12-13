import type { ReactNode } from 'react';

import { colors } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

/** Mirrors tailwind `primary` — use for non-className APIs (ActivityIndicator, Ionicons). */
export const FIELD_ORANGE = colors.primary;

/** Mirrors tailwind `text-muted` — inactive icon glyphs. */
export const FIELD_MUTED = colors.textMuted;

export const INPUT_SHADOW_STYLE = {
  shadowColor: colors.shadow,
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

/** Profile avatar circle in stack headers ({@link ProfileMenu}). */
export const HEADER_PROFILE_AVATAR_SIZE_CLASS = 'h-11 w-11';

/** Initial letter inside the profile avatar. */
export const HEADER_PROFILE_AVATAR_INITIAL_CLASS =
  'font-sans-bold text-card-title text-primary';

/** Icon glyph size balanced inside {@link HEADER_PROFILE_AVATAR_SIZE_CLASS} (~text-lg weight). */
export const HEADER_PROFILE_AVATAR_ICON_SIZE = 18;

/** Input value size — must stay ≥16 ({@link TYPE.input}); never use {@link TYPE.body}. */
export const INPUT_TEXT_STYLE = { fontSize: TYPE.input } as const;

export const DEFAULT_INPUT_CLASS =
  'h-[52px] bg-surface rounded-control border border-border px-5 py-4 text-text font-sans';

/**
 * Shared min height for picker-style controls (DateField / TimeField) so side-by-side
 * date+time rows stay vertically aligned when the value/placeholder text differs.
 */
export const FIELD_CONTROL_MIN_HEIGHT_CLASS = 'min-h-14';

/** Display text for Select/DateField values (same typography rules as TextInput). */
export const FIELD_VALUE_TEXT_CLASS = 'font-sans';

function stripInputTypography(className: string): string {
  return className
    .replace(
      /\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl|caption|body|button|input|card-title|section|screen)\b/g,
      '',
    )
    .replace(/\bleading-[\w-]+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const DEFAULT_PLACEHOLDER_COLOR = colors.placeholder;

export type LabelVariant = 'brand' | 'muted' | 'strong';

const LABEL_CLASSES: Record<LabelVariant, string> = {
  brand: 'font-sans text-body leading-6 text-text-muted mb-2 ml-1',
  muted: 'text-text-muted text-sm font-sans-medium tracking-wide mb-2 ml-1',
  strong: 'text-text font-sans-bold text-sm mb-2 ml-1',
};

/** Label typography without block spacing — inline checkbox labels, etc. */
export const FIELD_LABEL_TEXT_CLASS = 'font-sans text-body leading-6 text-text-muted';

export function labelClassName(variant: LabelVariant = 'brand'): string {
  return LABEL_CLASSES[variant];
}

function stripRadius(className?: string): string {
  if (!className) return '';
  return className.replace(/\brounded-[\w[\]-]+\b/g, '').replace(/\s+/g, ' ').trim();
}

export function mergeFieldClassName(
  className?: string,
  options?: { hasLeadingIcon?: boolean; hasTrailingAccessory?: boolean },
): string {
  const stripped = stripRadius(className ?? '');
  let merged = stripped ? `${DEFAULT_INPUT_CLASS} ${stripped}` : DEFAULT_INPUT_CLASS;
  merged = `${stripRadius(merged)} rounded-control`.trim();
  if (options?.hasLeadingIcon && !/\bpl-\d/.test(merged)) {
    merged = `${merged} pl-14`;
  }
  if (options?.hasTrailingAccessory && !/\bpr-\d/.test(merged)) {
    merged = `${merged} pr-12`;
  }
  return stripInputTypography(merged);
}

/** Dashboard stat column labels — type only (MATCHES / RUNS / WICKETS). */
export const STAT_LABEL_TYPE_CLASS =
  'font-sans-medium text-caption uppercase tracking-wider';

/** Stat labels + matching metadata rows (muted color). */
export const STAT_LABEL_TEXT_CLASS = `${STAT_LABEL_TYPE_CLASS} text-on-surface-variant`;

/** Validation / form error text — primary-700, AA on white. */
export const ERROR_TEXT_CLASS = 'font-sans text-sm text-error';

/** Inline helper below a field (includes spacing). */
export const FIELD_ERROR_TEXT_CLASS = 'ml-1 mt-1 font-sans text-sm text-error';

/** Error-state field border. */
export const ERROR_BORDER_CLASS = 'border-error';

/** Optional alert surface for grouped form/API errors. */
export const ERROR_ALERT_SURFACE_CLASS = 'rounded-control border border-error/30 bg-error-container p-3';

/** Validation error border on shared inputs. */
export function applyFieldErrorBorder(className: string): string {
  return className.replace(/\bborder-border\b/, ERROR_BORDER_CLASS);
}

export interface FieldChromeOptions {
  label?: string;
  labelVariant?: LabelVariant;
  leadingIcon?: ReactNode;
  trailingAccessory?: ReactNode;
  containerClassName?: string;
}

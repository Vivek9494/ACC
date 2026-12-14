import type { ReactNode } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';

import { colors, palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

import { useBottomTabBarHeight } from './BottomTabBar';
import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

export const EMPTY_MATCHES_ILLUSTRATION =
  require('../../../assets/illustrations/empty-matches.png') as number;

export const EMPTY_LEADERBOARD_ILLUSTRATION =
  require('../../../assets/illustrations/empty-leaderboard.png') as number;

export const EMPTY_BIRTHDAYS_ILLUSTRATION =
  require('../../../assets/illustrations/empty-birthdays.png') as number;

/** Full-page / large empty state (120 × 120). */
export const EMPTY_PLAYERS_ILLUSTRATION =
  require('../../../assets/illustrations/batsman.png') as number;

/** Compact section empty state (80 × 80). */
export const EMPTY_PLAYERS_SMALL_ILLUSTRATION =
  require('../../../assets/illustrations/batsman-small.png') as number;

export const CANCELLED_MATCH_ILLUSTRATION =
  require('../../../assets/illustrations/cancelled-match.png') as number;

const DEFAULT_IMAGE_SIZE = 120;
const COMPACT_IMAGE_SIZE = 80;
const BELOW_CONTENT_EXTRA = 16;

export type EmptyStateSize = 'default' | 'compact';

export interface EmptyStateProps {
  title: string;
  /** Body copy under the title (preferred). */
  description?: string;
  /** @deprecated Prefer {@link description}. */
  message?: string;
  /** Max lines for {@link description} (illustration layout). */
  descriptionNumberOfLines?: number;
  /**
   * Optional tertiary line under the description (e.g. cancelled match schedule).
   * 13px muted navy; 8px gap above.
   */
  meta?: string;
  /** Illustration above the title — Matches-style layout when set. */
  image?: ImageSourcePropType;
  /** Display size for {@link image}. Defaults from {@link size} (120 / 80). */
  imageSize?: number;
  /**
   * `compact` — section-level empty (80px art, tighter gaps, no tab-bar pad).
   * `default` — full-page / large empty (120px art).
   */
  size?: EmptyStateSize;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  /**
   * Custom action below the description (e.g. a shared Add Team button).
   * When set, takes precedence over {@link actionLabel} / {@link onAction}.
   */
  action?: ReactNode;
  /**
   * Legacy card-style glyph. Ignored when {@link image} is set.
   * @deprecated Prefer {@link image} for illustration empty states.
   */
  icon?: ReactNode;
  className?: string;
  /**
   * Clearance under the content so CTAs clear the bottom tab bar.
   * Defaults to true when {@link image} is set and {@link size} is not compact.
   */
  padForTabBar?: boolean;
}

/**
 * Empty list / section state.
 * Pass {@link image} for the illustration layout (Matches / Teams tabs and the
 * Matches bottom tab); omit it for the bordered card style.
 */
export function EmptyState({
  title,
  description,
  message,
  descriptionNumberOfLines,
  meta,
  image,
  imageSize,
  size = 'default',
  actionLabel,
  onAction,
  actionVariant = 'primary',
  action,
  icon,
  className,
  padForTabBar,
}: EmptyStateProps): React.ReactElement {
  const body = description ?? message;
  const showBuiltInAction = action == null && Boolean(actionLabel && onAction);
  const tabBarHeight = useBottomTabBarHeight();
  const compact = size === 'compact';
  const resolvedImageSize = imageSize ?? (compact ? COMPACT_IMAGE_SIZE : DEFAULT_IMAGE_SIZE);
  const clearTabBar = padForTabBar ?? (Boolean(image) && !compact);
  const paddingBottom = clearTabBar ? tabBarHeight + BELOW_CONTENT_EXTRA : undefined;

  if (image) {
    if (compact) {
      return (
        <View
          className={`w-full items-center px-4 ${className ?? ''}`.trim()}
          style={{ paddingVertical: 20, paddingBottom: paddingBottom ?? 20 }}
        >
          <Image
            source={image}
            style={{ width: resolvedImageSize, height: resolvedImageSize }}
            resizeMode="contain"
            accessible={false}
            accessibilityIgnoresInvertColors
          />
          <Text
            className="text-center font-sans-semibold"
            style={{
              marginTop: 12,
              fontSize: TYPE.body,
              lineHeight: 22,
              color: colors.text,
            }}
          >
            {title}
          </Text>
          {body ? (
            <Text
              className="text-center font-sans"
              numberOfLines={descriptionNumberOfLines ?? 2}
              style={{
                marginTop: 4,
                fontSize: 13,
                lineHeight: 18,
                color: palette.navySecondary,
              }}
            >
              {body}
            </Text>
          ) : null}
          {meta ? (
            <Text
              className="text-center font-sans"
              style={{
                marginTop: 8,
                fontSize: 13,
                lineHeight: 18,
                color: palette.navyMuted,
              }}
            >
              {meta}
            </Text>
          ) : null}
          {action ? <View className="mt-3 w-full items-center">{action}</View> : null}
          {showBuiltInAction ? (
            <Button
              variant={actionVariant}
              label={actionLabel}
              onPress={onAction}
              className="mt-3 w-full max-w-xs"
            />
          ) : null}
        </View>
      );
    }

    return (
      <View
        className={`w-full items-center px-6 ${className ?? ''}`.trim()}
        style={{ paddingTop: clearTabBar ? 24 : 0, paddingBottom }}
      >
        <Image
          source={image}
          style={{ width: resolvedImageSize, height: resolvedImageSize, alignSelf: 'center' }}
          resizeMode="contain"
          accessible={false}
          accessibilityIgnoresInvertColors
        />
        <View className="w-full items-center" style={{ marginTop: 16 }}>
          <Text className="text-center font-sans-semibold text-base text-on-surface">{title}</Text>
          {body ? (
            <Text
              className="mt-2 text-center font-sans text-sm text-on-surface-variant"
              numberOfLines={descriptionNumberOfLines}
            >
              {body}
            </Text>
          ) : null}
          {meta ? (
            <Text
              className="text-center font-sans"
              style={{
                marginTop: 8,
                fontSize: 13,
                lineHeight: 18,
                color: palette.navyMuted,
              }}
            >
              {meta}
            </Text>
          ) : null}
        </View>
        {action ? <View className="mt-4 w-full max-w-xs items-center">{action}</View> : null}
        {showBuiltInAction ? (
          <Button
            variant={actionVariant}
            label={actionLabel}
            onPress={onAction}
            className="mt-4 w-full max-w-xs"
          />
        ) : null}
      </View>
    );
  }

  return (
    <View
      className={`items-center rounded-control border border-outline-variant bg-surface-container-lowest px-6 py-12 ${className ?? ''}`.trim()}
      style={paddingBottom != null ? { paddingBottom } : undefined}
    >
      {icon ? <View className="mb-4">{icon}</View> : null}
      <Text className="text-center font-sans-semibold text-base text-on-surface">{title}</Text>
      {body ? (
        <Text className="mt-2 text-center font-sans text-sm text-on-surface-variant">{body}</Text>
      ) : null}
      {action ? <View className="mt-6 w-full max-w-xs items-center">{action}</View> : null}
      {showBuiltInAction ? (
        <Button
          variant={actionVariant}
          label={actionLabel}
          onPress={onAction}
          className="mt-6 w-full max-w-xs"
        />
      ) : null}
    </View>
  );
}

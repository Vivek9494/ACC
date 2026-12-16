import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { colors } from '@/theme/colors';

import { useAuth } from '../../lib/auth-context';
import { useSafeNavigate } from '../../lib/use-safe-navigate';
import { ProfileMenu } from './ProfileMenu';
import { BirthdayHeaderButton } from './BirthdayHeaderButton';
import { BroadcastMessageHeaderButton } from './BroadcastMessageHeaderButton';
import { Text } from './Text';
import { WHITE_ICON_SHADOW } from './AccentGradientFill';
import { FIELD_ORANGE, INPUT_SHADOW_STYLE } from './fieldStyles';

export interface ScreenHeaderProps {
  onBack?: () => void;
  /** Optional title below the icon row (e.g. screen name). */
  title?: string;
  /**
   * `below` (default) = title under the icon row.
   * `inline` = title on the left of the top header row (tab roots).
   */
  titlePlacement?: 'below' | 'inline';
  /** Optional action on the title row, right-aligned (e.g. add button / ⋮). */
  titleTrailing?: ReactNode;
  /** When set, shows an info icon beside the below title. */
  onTitleInfoPress?: () => void;
  /** Accessibility label for the title info button. Defaults to “About {title}”. */
  titleInfoAccessibilityLabel?: string;
  /** Optional helper line under the title. */
  subtitle?: string;
  /** Max lines for the below/inline title. Default 1. */
  titleNumberOfLines?: number;
  /** When true, title uses brand orange instead of navy. */
  accentTitle?: boolean;
  /** When false, omits the back arrow (tab roots / auth). Default true. */
  showBack?: boolean;
  showProfileMenu?: boolean;
  /** Optional actions rendered before the profile menu (e.g. edit icon). */
  trailing?: ReactNode;
  /** Tighter padding for dense screens (e.g. live scoring). */
  compact?: boolean;
  /** Optional root className override (e.g. Tournaments tab title spacing). */
  className?: string;
}

const iconButtonClass = (_compact: boolean): string =>
  'h-10 w-10 items-center justify-center rounded-control active:bg-press';

/**
 * Standard stack header: orange back arrow + optional title + profile menu.
 *
 * Page titles belong here (`title` / `subtitle`), not in the scroll body.
 * Content under the header should start with `pt-2` (same as Add Team).
 */
export function ScreenHeader({
  onBack,
  title,
  titlePlacement = 'below',
  titleTrailing,
  onTitleInfoPress,
  titleInfoAccessibilityLabel,
  subtitle,
  titleNumberOfLines = 1,
  accentTitle = false,
  showBack = true,
  showProfileMenu = true,
  trailing,
  compact = false,
  className,
}: ScreenHeaderProps): React.ReactElement {
  const router = useRouter();
  const { safePush } = useSafeNavigate();
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';
  /** Guests never see ProfileMenu ("U" fallback); same sign-in control as GuestHeader. */
  const showAuthenticatedChrome = showProfileMenu && isAuthenticated;
  const showGuestSignIn = showProfileMenu && !isAuthenticated;
  const inlineTitle = titlePlacement === 'inline' && Boolean(title);
  const showBelowTitleRow = Boolean(
    titleTrailing || onTitleInfoPress || (title && titlePlacement === 'below'),
  );

  function handleBack(): void {
    if (onBack) {
      onBack();
      return;
    }
    router.back();
  }

  const titleClass = `font-sans-bold ${accentTitle ? 'text-primary' : 'text-on-surface'}`;

  return (
    <View
      className={
        className
          ? `px-4 ${className}`
          : `gap-2 px-4 ${compact ? 'py-1' : 'py-3'}`
      }
    >
      <View className="flex-row items-center gap-2">
        {showBack ? (
          <Pressable
            onPress={handleBack}
            className={`${iconButtonClass(compact)} shrink-0`}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <View
              className="h-10 w-10 items-center justify-center rounded-control border border-[#DCEBEE] bg-white"
              style={WHITE_ICON_SHADOW}
            >
              <Ionicons name="arrow-back" size={18} color="#01406D" />
            </View>
          </Pressable>
        ) : inlineTitle ? (
          <Text
            variant="screenTitle"
            numberOfLines={titleNumberOfLines}
            adjustsFontSizeToFit={titleNumberOfLines === 1}
            minimumFontScale={0.85}
            className={`min-w-0 flex-1 ${titleClass}`}
          >
            {title}
          </Text>
        ) : (
          <View className={`${iconButtonClass(compact)} shrink-0`} />
        )}
        <View
          className={`min-w-0 flex-row items-center justify-end gap-2 ${inlineTitle ? 'shrink-0' : 'flex-1'}`}
        >
          {showAuthenticatedChrome ? (
            <>
              <BirthdayHeaderButton compact={compact} />
              <BroadcastMessageHeaderButton compact={compact} />
            </>
          ) : null}
          {trailing ? <View className="max-w-full shrink">{trailing}</View> : null}
          {showAuthenticatedChrome ? (
            <ProfileMenu />
          ) : showGuestSignIn ? (
            <Pressable
              onPress={() => safePush('/login')}
              accessibilityRole="button"
              accessibilityLabel="Sign in or create account"
              className={`${iconButtonClass(compact)} shrink-0 bg-surface`}
              style={INPUT_SHADOW_STYLE}
            >
              <Ionicons
                name="person-circle-outline"
                size={compact ? 24 : 28}
                color={colors.textMuted}
              />
            </Pressable>
          ) : !trailing ? (
            <View className={compact ? 'h-9 w-9' : 'h-10 w-10'} />
          ) : null}
        </View>
      </View>
      {showBelowTitleRow ? (
        <View className="flex-row flex-wrap items-center gap-x-3 gap-y-2">
          {title && titlePlacement === 'below' ? (
            <View className="min-w-[70%] max-w-full flex-1 flex-row items-center gap-2">
              <Text
                variant="screenTitle"
                numberOfLines={titleNumberOfLines}
                adjustsFontSizeToFit={titleNumberOfLines === 1 && !titleTrailing}
                minimumFontScale={0.85}
                className={`min-w-0 flex-1 ${titleClass}`}
              >
                {title}
              </Text>
              {onTitleInfoPress ? (
                <Pressable
                  onPress={onTitleInfoPress}
                  accessibilityRole="button"
                  accessibilityLabel={titleInfoAccessibilityLabel ?? `About ${title}`}
                  hitSlop={8}
                  className="h-8 w-8 shrink-0 items-center justify-center active:opacity-70"
                >
                  <MaterialIcons name="info-outline" size={20} color={FIELD_ORANGE} />
                </Pressable>
              ) : null}
            </View>
          ) : titleTrailing ? (
            <View className="min-w-0 flex-1" />
          ) : null}
          {titleTrailing ? <View className="shrink-0">{titleTrailing}</View> : null}
        </View>
      ) : null}
      {subtitle ? (
        <Text className="font-sans text-sm text-text-muted" style={{ color: colors.textMuted }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

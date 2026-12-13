import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  type AppStateStatus,
  Platform,
  Pressable,
  Text as RNText,
  View,
} from 'react-native';

import { useAuth } from '../../lib/auth-context';
import { resolveBirthdaysHref } from '../../lib/birthday-route';
import { getBirthdayTodayCount } from '../../lib/api';
import { Text } from './Text';

export interface BirthdayHeaderButtonProps {
  compact?: boolean;
}

const BADGE_CAP = 9;

const EMOJI_FONT = Platform.select({
  ios: 'Apple Color Emoji',
  android: 'Noto Color Emoji',
  default: undefined,
});

function formatBadgeCount(count: number): string {
  return count > BADGE_CAP ? `${BADGE_CAP}+` : String(count);
}

/** Opens today's birthdays list — shown before profile (and broadcast when present). */
export function BirthdayHeaderButton({
  compact = false,
}: BirthdayHeaderButtonProps): React.ReactElement | null {
  const { user } = useAuth();
  const router = useRouter();
  const href = user ? resolveBirthdaysHref(user) : null;
  const [todayCount, setTodayCount] = useState(0);

  const refreshTodayCount = useCallback(() => {
    if (!href) {
      setTodayCount(0);
      return;
    }
    void getBirthdayTodayCount()
      .then((result) => setTodayCount(result.count))
      .catch(() => setTodayCount(0));
  }, [href]);

  useEffect(() => {
    refreshTodayCount();
  }, [refreshTodayCount]);

  useEffect(() => {
    const onAppState = (next: AppStateStatus): void => {
      if (next === 'active') {
        refreshTodayCount();
      }
    };
    const subscription = AppState.addEventListener('change', onAppState);
    return () => subscription.remove();
  }, [refreshTodayCount]);

  if (!href) {
    return null;
  }

  const sizeClass = compact ? 'h-9 w-9' : 'h-10 w-10';
  const showBadge = todayCount > 0;

  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={
        showBadge
          ? `Birthdays, ${todayCount} today`
          : 'Birthdays'
      }
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      className={`${sizeClass} relative shrink-0 items-center justify-center rounded-full active:bg-press`}
    >
      <RNText
        allowFontScaling={false}
        style={{
          fontSize: compact ? 22 : 24,
          lineHeight: compact ? 26 : 28,
          fontFamily: EMOJI_FONT,
          textAlign: 'center',
          ...(Platform.OS === 'android' ? { includeFontPadding: false } : null),
        }}
      >
        🎂
      </RNText>
      {showBadge ? (
        <View
          pointerEvents="none"
          className="absolute -right-0.5 -top-0.5 min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1"
        >
          <Text variant="caption" className="font-sans-bold leading-4 text-on-primary">
            {formatBadgeCount(todayCount)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

import { UserRole } from '@acc/types';
import { useRouter, type Href } from 'expo-router';
import { Platform, Pressable, Text as RNText } from 'react-native';

import { useAuth } from '../../lib/auth-context';

function broadcastManagementHref(role: UserRole): Href | null {
  if (role === UserRole.Admin) {
    return '/admin/broadcast';
  }
  if (role === UserRole.ClubManager) {
    return '/club-manager/broadcast';
  }
  return null;
}

const EMOJI_FONT = Platform.select({
  ios: 'Apple Color Emoji',
  android: 'Noto Color Emoji',
  default: undefined,
});

export interface BroadcastMessageHeaderButtonProps {
  compact?: boolean;
}

/** Admin / Club Manager — opens broadcast message management (header, before profile menu). */
export function BroadcastMessageHeaderButton({
  compact = false,
}: BroadcastMessageHeaderButtonProps): React.ReactElement | null {
  const { user } = useAuth();
  const router = useRouter();
  const href = user ? broadcastManagementHref(user.role) : null;

  if (!href) {
    return null;
  }

  const sizeClass = compact ? 'h-9 w-9' : 'h-10 w-10';

  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel="Announcements"
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      className={`${sizeClass} shrink-0 items-center justify-center rounded-full active:bg-press`}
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
        🔔
      </RNText>
    </Pressable>
  );
}

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, palette } from '@/theme/colors';
import { radius } from '@/theme/radius';
import { TYPE } from '@/theme/typography';

import { MarqueeText } from '../ui/MarqueeText';
import { Text } from '../ui/Text';

const LOGO_SIZE = 36;
const ROW_HEIGHT = 64;
const FALLBACK_BG = palette.navyTint;
const PRESSED_BG = '#FFF4EB';
const CONFIRMED_TEXT = '#17804D';
const STATUS_MUTED = palette.navySecondary;

const ROW_SHADOW = {
  boxShadow: '0px 4px 12px -6px rgba(1, 64, 109, 0.18)',
} as const;

const ROW_SHADOW_NATIVE = {
  shadowColor: palette.navy,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.18,
  shadowRadius: 6,
  elevation: 3,
} as const;

function teamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function RowLogo({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}): React.ReactElement {
  const resolved = logoUrl?.trim() ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const showImage = Boolean(resolved && !failed);

  return (
    <View style={styles.logo}>
      {showImage && resolved ? (
        <Image
          source={{ uri: resolved }}
          style={styles.logoImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      ) : (
        <View style={styles.logoFallback} accessibilityLabel={name}>
          <Text className="font-sans-semibold text-caption text-on-surface">
            {teamInitials(name)}
          </Text>
        </View>
      )}
    </View>
  );
}

export interface Playing11ConfirmRowProps {
  teamName: string;
  logoUrl?: string | null;
  confirmed: boolean;
  onPress: () => void;
}

/**
 * White full-width Playing 11 confirm row inside the teal Match Detail card.
 * Visual chrome only — caller owns navigation.
 */
export function Playing11ConfirmRow({
  teamName,
  logoUrl = null,
  confirmed,
  onPress,
}: Playing11ConfirmRowProps): React.ReactElement {
  const [pressed, setPressed] = useState(false);
  const statusLabel = confirmed ? 'Playing 11 confirmed' : 'Confirm Playing 11';
  const a11yLabel = `${statusLabel} · ${teamName}`;

  return (
    <View
      style={[
        styles.shadowWrap,
        Platform.OS === 'web' ? ROW_SHADOW : ROW_SHADOW_NATIVE,
        pressed ? styles.shadowWrapPressed : null,
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        style={[styles.row, pressed ? styles.rowPressed : null]}
      >
        <RowLogo name={teamName} logoUrl={logoUrl} />
        <View style={styles.middle}>
          <Text
            style={[
              styles.statusLine,
              { color: confirmed ? CONFIRMED_TEXT : STATUS_MUTED },
            ]}
            numberOfLines={1}
          >
            {statusLabel}
          </Text>
          <MarqueeText
            text={teamName}
            align="left"
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
          />
        </View>
        {confirmed ? (
          <Text style={styles.check} accessibilityElementsHidden>
            ✅
          </Text>
        ) : (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.primary}
            accessibilityElementsHidden
          />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    width: '100%',
    borderRadius: radius,
    backgroundColor: colors.surface,
  },
  shadowWrapPressed: {
    transform: [{ scale: 0.98 }],
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: PRESSED_BG,
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    overflow: 'hidden',
    flexShrink: 0,
    backgroundColor: FALLBACK_BG,
  },
  logoImage: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
  },
  logoFallback: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FALLBACK_BG,
  },
  middle: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 2,
  },
  statusLine: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  teamName: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.body,
    lineHeight: 22,
    color: colors.primary,
  },
  teamNameShell: {
    alignSelf: 'stretch',
  },
  check: {
    fontSize: 16,
    lineHeight: 20,
    flexShrink: 0,
  },
});

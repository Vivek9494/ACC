import {
  BroadcastDisplayStatus,
  type BroadcastDisplayStatus as BroadcastStatus,
} from '@acc/types';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type NativeSyntheticEvent,
  type TextLayoutEventData,
} from 'react-native';

import { resolveMediaDisplayUrl } from '../../lib/media-url';
import { radius } from '../../theme/radius';
import { StatusPill } from './StatusPill';
import { Text } from '@acc/ui';

const BANNER_ASPECT = 16 / 9;
const CARD_BG = '#F5FEFE';
const BADGE_SCRIM =
  'linear-gradient(to bottom, rgba(1, 64, 109, 0.25), rgba(1, 64, 109, 0))';
const MESSAGE_COLLAPSED_LINES = 3;

/**
 * Soft navy-tinted card shadow — same as Team cards on #F5FEFE.
 * Outer wrapper only — never pair with overflow:hidden.
 */
const ANNOUNCEMENT_CARD_SHADOW = {
  boxShadow:
    '0px 8px 24px -12px rgba(1, 64, 109, 0.14), 0px 2px 6px rgba(1, 64, 109, 0.05)',
  shadowColor: '#01406D',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.12,
  shadowRadius: 12,
  elevation: 3,
} as const;

export interface AnnouncementCardProps {
  title: string;
  text?: string | null;
  imageUrl?: string | null;
  status: BroadcastStatus;
  /** When set, tapping the image banner runs this (e.g. open full-screen viewer). */
  onImagePress?: () => void;
}

function BannerShimmer(): React.ReactElement {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 700,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.shimmer, { opacity }]}
    />
  );
}

/**
 * Broadcast / announcement card — same chrome as {@link TournamentDashboardCard}
 * (16:9 banner, status pill, white content, tournament shadows).
 */
export function AnnouncementCard({
  title,
  text,
  imageUrl,
  status,
  onImagePress,
}: AnnouncementCardProps): React.ReactElement {
  const expired = status === BroadcastDisplayStatus.Expired;
  const displayImageUrl = resolveMediaDisplayUrl(imageUrl?.trim() || null);
  const hasImage = Boolean(displayImageUrl);
  const message = text?.trim() ?? '';
  const hasMessage = message.length > 0;

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showReadMore, setShowReadMore] = useState(false);

  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
  }, [displayImageUrl]);

  useEffect(() => {
    setExpanded(false);
    setShowReadMore(false);
  }, [message]);

  const pillVariant = expired ? 'cancelled' : 'completed';
  const pillLabel = expired ? 'Expired' : 'Active';
  const showBanner = hasImage && !imageFailed;

  function onMessageTextLayout(event: NativeSyntheticEvent<TextLayoutEventData>): void {
    if (expanded) {
      return;
    }
    if (event.nativeEvent.lines.length >= MESSAGE_COLLAPSED_LINES) {
      setShowReadMore(true);
    }
  }

  const statusBadge = (
    <View style={showBanner ? styles.badgeOnBanner : undefined}>
      <StatusPill variant={pillVariant} label={pillLabel} />
    </View>
  );

  const banner = showBanner ? (
    <View style={styles.banner}>
      {!imageLoaded ? <BannerShimmer /> : null}
      <Image
        source={{ uri: displayImageUrl! }}
        style={[StyleSheet.absoluteFillObject, expired ? styles.bannerExpired : null]}
        contentFit="cover"
        contentPosition="center"
        cachePolicy="memory-disk"
        transition={200}
        onLoad={() => setImageLoaded(true)}
        onError={() => {
          setImageFailed(true);
          setImageLoaded(false);
        }}
      />
      {expired ? <View pointerEvents="none" style={styles.bannerExpiredWash} /> : null}
      <View
        pointerEvents="none"
        style={[
          styles.badgeScrim,
          Platform.OS === 'web'
            ? ({ backgroundImage: BADGE_SCRIM } as const)
            : { experimental_backgroundImage: BADGE_SCRIM },
        ]}
      />
      {statusBadge}
    </View>
  ) : null;

  const content = (
    <View className="gap-[10px] p-4" style={styles.content}>
      <View className="flex-row items-start justify-between gap-2">
        <Text
          variant="cardTitle"
          className="min-w-0 flex-1 font-sans-bold text-[#01406D]"
          numberOfLines={2}
        >
          {title}
        </Text>
        {!showBanner ? statusBadge : null}
      </View>

      {hasMessage ? (
        <View className="gap-1">
          <Text
            className="font-sans text-body text-[#01406D]"
            numberOfLines={expanded ? undefined : MESSAGE_COLLAPSED_LINES}
            onTextLayout={onMessageTextLayout}
          >
            {message}
          </Text>
          {showReadMore && !expanded ? (
            <Pressable
              onPress={() => setExpanded(true)}
              accessibilityRole="button"
              accessibilityLabel="Read more"
              hitSlop={6}
              className="self-start active:opacity-70"
            >
              <Text className="font-sans-semibold text-body text-[#01B4BA]">Read more</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.outer, ANNOUNCEMENT_CARD_SHADOW]}>
      <View style={styles.inner}>
        {banner && onImagePress ? (
          <Pressable
            onPress={onImagePress}
            accessibilityRole="button"
            accessibilityLabel="View full announcement image"
            className="active:opacity-90"
          >
            {banner}
          </Pressable>
        ) : (
          banner
        )}
        {content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderRadius: radius,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: '#DCEBEE',
  },
  inner: {
    borderRadius: radius,
    overflow: 'hidden',
    backgroundColor: CARD_BG,
  },
  content: {
    backgroundColor: CARD_BG,
  },
  banner: {
    width: '100%',
    aspectRatio: BANNER_ASPECT,
    backgroundColor: '#E2EBF2',
  },
  bannerExpired: {
    opacity: 0.85,
  },
  bannerExpiredWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(245, 254, 254, 0.4)',
  },
  shimmer: {
    backgroundColor: '#E2EBF2',
  },
  badgeScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '30%',
  },
  badgeOnBanner: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
});

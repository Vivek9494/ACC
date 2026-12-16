import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import type { TournamentSummary } from '@acc/types';
import { colors } from '@/theme/colors';

import {
  formatTournamentDateRange,
  tournamentCardScopeLine,
  tournamentStatusPill,
} from '../../lib/tournament-display';
import { resolveMediaDisplayUrl } from '../../lib/media-url';
import { BallTypeIcon } from './BallTypeIcon';
import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { OverflowMenu, type OverflowMenuAction } from './OverflowMenu';
import { StatusPill } from './StatusPill';
import { Text } from './Text';
import { radius } from '../../theme/radius';

export interface TournamentDashboardCardProps {
  tournament: TournamentSummary;
  onPress?: () => void;
  /** When true, shows a Cancelled badge instead of lifecycle state. */
  cancelled?: boolean;
  /** Permission-driven overflow actions; when set, replaces the default ellipsis handler. */
  menuActions?: OverflowMenuAction[];
  onOverflowPress?: () => void;
  /** Rasterize while the tournaments pager is dragging (Android). */
  hardwareTexture?: boolean;
}

const BANNER_ASPECT = 16 / 9;
const FALLBACK_GRADIENT =
  'linear-gradient(to bottom right, #01406D, #01B4BA)';
const BADGE_SCRIM =
  'linear-gradient(to bottom, rgba(1, 64, 109, 0.25), rgba(1, 64, 109, 0))';

const LEATHER_PATTERN = require('../../../assets/icons/leather-ball.png') as number;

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

function BannerFallback({ initial }: { initial: string }): React.ReactElement {
  return (
    <View style={styles.fallback}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'web'
            ? ({ backgroundImage: FALLBACK_GRADIENT } as const)
            : { experimental_backgroundImage: FALLBACK_GRADIENT },
        ]}
      />
      <View pointerEvents="none" style={styles.fallbackPatternWrap}>
        <Image
          source={LEATHER_PATTERN}
          style={styles.fallbackPattern}
          contentFit="contain"
        />
      </View>
      <Text style={styles.fallbackLetter}>{initial}</Text>
    </View>
  );
}

/**
 * Tournament list card with full-bleed 16:9 banner.
 * Card body and overflow menu are sibling pressables (not nested) so web does not
 * emit invalid `<button>` inside `<button>` markup.
 */
export const TournamentDashboardCard = memo(function TournamentDashboardCard({
  tournament,
  onPress,
  cancelled = false,
  menuActions,
  onOverflowPress,
  hardwareTexture = false,
}: TournamentDashboardCardProps): React.ReactElement {
  const pill = tournamentStatusPill(tournament, { cancelled });
  const displayPosterUrl = resolveMediaDisplayUrl(tournament.posterUrl);
  const hasMenu =
    (menuActions != null && menuActions.length > 0) || onOverflowPress != null;
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const initial = tournament.name.slice(0, 1).toUpperCase() || 'T';
  const showRemote = Boolean(displayPosterUrl) && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
    setImageLoaded(false);
  }, [displayPosterUrl]);

  const banner = (
    <View style={styles.banner}>
      {showRemote ? (
        <>
          {!imageLoaded ? <BannerShimmer /> : null}
          <Image
            source={{ uri: displayPosterUrl! }}
            style={[StyleSheet.absoluteFillObject, cancelled ? styles.bannerCancelled : null]}
            contentFit="cover"
            contentPosition="center"
            cachePolicy="memory-disk"
            transition={200}
            recyclingKey={tournament.id}
            // shortcut: no CDN resize URL — expo-image decodes into the 16:9 box
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageFailed(true);
              setImageLoaded(false);
            }}
          />
          {cancelled ? (
            <View pointerEvents="none" style={styles.bannerCancelledWash} />
          ) : null}
        </>
      ) : (
        <BannerFallback initial={initial} />
      )}

      <View
        pointerEvents="none"
        style={[
          styles.badgeScrim,
          Platform.OS === 'web'
            ? ({ backgroundImage: BADGE_SCRIM } as const)
            : { experimental_backgroundImage: BADGE_SCRIM },
        ]}
      />

      <View style={styles.badge}>
        <StatusPill variant={pill.variant} label={pill.label} />
      </View>
    </View>
  );

  const overflowControl =
    menuActions && menuActions.length > 0 ? (
      <OverflowMenu actions={menuActions} />
    ) : onOverflowPress ? (
      <Pressable
        onPress={onOverflowPress}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="More options"
      >
        <Ionicons name="ellipsis-vertical" size={20} color={colors.textMuted} />
      </Pressable>
    ) : null;

  const dateClass = cancelled
    ? 'font-sans text-body text-[#8FA6B8]'
    : 'font-sans text-body text-on-surface-variant';
  const metaEmojiStyle = cancelled ? styles.metaEmojiDimmed : null;

  const meta = (
    <View className="gap-[10px]">
      <View style={styles.metaRow}>
        <View
          style={styles.metaEmojiBox}
          accessible={false}
          importantForAccessibility="no"
        >
          <Text style={[styles.metaEmoji, metaEmojiStyle]}>📍</Text>
        </View>
        <Text className={`flex-1 ${dateClass}`} numberOfLines={1}>
          {tournamentCardScopeLine(tournament)}
        </Text>
      </View>

      <View className="flex-row items-center justify-between">
        <View style={styles.metaRow}>
          <View
            style={styles.metaEmojiBox}
            accessible={false}
            importantForAccessibility="no"
          >
            <Text style={[styles.metaEmoji, metaEmojiStyle]}>📅</Text>
          </View>
          <Text className={dateClass}>
            {formatTournamentDateRange(tournament.startAt, tournament.endAt)}
          </Text>
        </View>
        <BallTypeIcon ballType={tournament.ballType} size={24} />
      </View>
    </View>
  );

  return (
    <View
      style={[styles.outer, cancelled ? styles.outerCancelled : INPUT_SHADOW_STYLE]}
      shouldRasterizeIOS
      renderToHardwareTextureAndroid={hardwareTexture}
    >
      <View style={styles.inner}>
        {onPress ? (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={tournament.name}
            className="active:opacity-90"
          >
            {banner}
          </Pressable>
        ) : (
          banner
        )}

        <View className="gap-[10px] p-4">
          <View className="flex-row items-start justify-between gap-2">
            {onPress ? (
              <Pressable
                onPress={onPress}
                accessibilityRole="button"
                className="min-w-0 flex-1 active:opacity-90"
              >
                <Text
                  variant="cardTitle"
                  className="font-sans-bold text-[#01406D]"
                  numberOfLines={2}
                >
                  {tournament.name}
                </Text>
              </Pressable>
            ) : (
              <Text
                variant="cardTitle"
                className="min-w-0 flex-1 font-sans-bold text-[#01406D]"
                numberOfLines={2}
              >
                {tournament.name}
              </Text>
            )}
            {hasMenu ? overflowControl : null}
          </View>

          {onPress ? (
            <Pressable
              onPress={onPress}
              accessibilityRole="button"
              className="active:opacity-90"
            >
              {meta}
            </Pressable>
          ) : (
            meta
          )}
        </View>
      </View>
    </View>
  );
});

const CANCELLED_CARD_SHADOW = {
  shadowColor: '#01406D',
  shadowOpacity: 0.1,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  outer: {
    borderRadius: radius,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBEE',
  },
  outerCancelled: {
    ...CANCELLED_CARD_SHADOW,
  },
  inner: {
    borderRadius: radius,
    overflow: 'hidden',
  },
  banner: {
    width: '100%',
    aspectRatio: BANNER_ASPECT,
    backgroundColor: '#E2EBF2',
  },
  bannerCancelled: {
    opacity: 0.85,
  },
  bannerCancelledWash: {
    ...StyleSheet.absoluteFillObject,
    // Static overlay (no live greyscale filter) — cheaper while the pager slides.
    backgroundColor: 'rgba(245, 254, 254, 0.4)',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  metaEmojiBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaEmoji: {
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
  },
  metaEmojiDimmed: {
    opacity: 0.6,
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
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  fallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#01406D',
  },
  fallbackPatternWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackPattern: {
    width: 120,
    height: 120,
    opacity: 0.08,
  },
  fallbackLetter: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 48,
    color: 'rgba(255, 255, 255, 0.9)',
  },
});

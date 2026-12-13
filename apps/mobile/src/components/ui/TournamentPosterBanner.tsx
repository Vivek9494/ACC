import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { resolveMediaDisplayUrl } from '../../lib/media-url';
import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { Text } from './Text';

export interface TournamentPosterBannerProps {
  posterUrl: string | null;
  name: string;
  className?: string;
  /** Optional overlay (e.g. status pill) — top-right, same as list cards. */
  badge?: ReactNode;
}

/** Same 16:9 framing as {@link TournamentDashboardCard} banners. */
const BANNER_ASPECT = 16 / 9;

const BADGE_SCRIM =
  'linear-gradient(to bottom, rgba(1, 64, 109, 0.25), rgba(1, 64, 109, 0))';

/**
 * Full-bleed tournament poster banner. Shadow on the outer shell; inner clip rounds
 * corners (`rounded-control`) without clipping the shadow.
 * Aspect ratio matches tournament list cards (16:9).
 */
export function TournamentPosterBanner({
  posterUrl,
  name,
  className,
  badge,
}: TournamentPosterBannerProps): React.ReactElement {
  const displayPosterUrl = resolveMediaDisplayUrl(posterUrl);

  if (__DEV__ && posterUrl) {
    console.log('[TournamentPosterBanner] poster source', {
      raw: posterUrl.slice(0, 120),
      display: displayPosterUrl?.slice(0, 120) ?? null,
      isPresigned: posterUrl.includes('X-Amz-Signature='),
      isStorageKey: posterUrl.startsWith('posters/'),
    });
  }

  return (
    <View className={className}>
      <View className="rounded-control bg-surface" style={INPUT_SHADOW_STYLE}>
        <View className="overflow-hidden rounded-control">
          <View
            className="relative w-full bg-surface-container-high"
            style={{ aspectRatio: BANNER_ASPECT }}
          >
            {displayPosterUrl ? (
              <Image
                source={{ uri: displayPosterUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                cachePolicy="memory-disk"
                onError={() => {
                  if (__DEV__) {
                    console.warn('[TournamentPosterBanner] poster failed to load', {
                      uri: displayPosterUrl.slice(0, 160),
                    });
                  }
                }}
              />
            ) : (
              <View className="h-full w-full items-center justify-center bg-surface-container-high">
                <Text className="font-sans-bold text-4xl text-on-surface-variant">
                  {name.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
            {badge ? (
              <>
                <View
                  pointerEvents="none"
                  style={[
                    styles.badgeScrim,
                    Platform.OS === 'web'
                      ? ({ backgroundImage: BADGE_SCRIM } as const)
                      : { experimental_backgroundImage: BADGE_SCRIM },
                  ]}
                />
                <View style={styles.badge}>{badge}</View>
              </>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});

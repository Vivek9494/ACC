import type { VerifiedRegisteredPlayerRow } from '@acc/types';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { colors } from '@/theme/colors';

import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { VerifyPlayerRatingsRow } from '../tournament/verify-players/VerifyPlayerRatingsRow';
import type { RatingKey } from './registered-player-filters';
import { Button, Text } from '@acc/ui';

export interface RegisteredPlayerListCardProps {
  player: VerifiedRegisteredPlayerRow;
  /** Whole-card tap — opens the player profile. */
  onPress?: () => void;
  onToggleFavourite?: () => void;
  favouritePending?: boolean;
  onViewVideo?: () => void;
  /** Ratings the list is currently ranked by. */
  highlightRatings?: readonly RatingKey[];
  /** Defaults to "View <name>'s profile". */
  accessibilityLabel?: string;
}

/** One verified registrant on the Registered Players / Favourite Players lists. */
export function RegisteredPlayerListCard({
  player,
  onPress,
  onToggleFavourite,
  favouritePending = false,
  onViewVideo,
  highlightRatings,
  accessibilityLabel,
}: RegisteredPlayerListCardProps): React.ReactElement {
  const fullName = `${player.firstName} ${player.lastName}`;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `View ${fullName}'s profile`}
      className="overflow-hidden rounded-control border border-outline-variant/30 bg-surface-container-lowest p-4 active:opacity-90"
    >
      <View className="flex-row items-center gap-3">
        <PlayerAvatar
          firstName={player.firstName}
          profilePhotoUrl={player.profilePhotoUrl}
          shape="circle"
        />
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold text-lg text-on-surface" numberOfLines={1}>
            {fullName}
          </Text>
          <Text
            className="mt-0.5 font-sans text-sm text-on-surface-variant"
            numberOfLines={1}
          >
            {player.centerName}
          </Text>
        </View>
        {onToggleFavourite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={player.isFavourited ? 'Remove favourite' : 'Add favourite'}
            className="shrink-0 p-1"
            disabled={favouritePending}
            onPress={onToggleFavourite}
          >
            <MaterialIcons
              name={player.isFavourited ? 'favorite' : 'favorite-border'}
              size={24}
              color={player.isFavourited ? colors.secondary : colors.textMuted}
            />
          </Pressable>
        ) : null}
        {onPress ? (
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        ) : null}
      </View>

      <View className="mt-4 w-full rounded-control bg-surface-container-low px-2 py-2">
        <VerifyPlayerRatingsRow
          batting={player.battingRating}
          bowling={player.bowlingRating}
          fielding={player.fieldingRating}
          highlight={highlightRatings}
        />
      </View>

      {player.hasSkillVideo && onViewVideo ? (
        <View className="mt-4 flex-row justify-end">
          <Button
            variant="tertiary"
            label="View Video"
            onPress={onViewVideo}
            className="h-9 rounded-full border-primary px-4"
            textClassName="text-primary"
          />
        </View>
      ) : null}
    </Pressable>
  );
}

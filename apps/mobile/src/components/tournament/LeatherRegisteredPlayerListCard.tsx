import {
  REGISTRATION_PLAYER_TYPE_LABELS,
  type RegistrationSummary,
} from '@acc/types';
import { Pressable, View } from 'react-native';

import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { Text } from '../ui/Text';

function formatPlayerType(
  playerType: RegistrationSummary['playerType'],
): string | null {
  if (!playerType) {
    return null;
  }
  return REGISTRATION_PLAYER_TYPE_LABELS[playerType];
}

export interface LeatherRegisteredPlayerListCardProps {
  player: RegistrationSummary;
  onPress?: () => void;
}

/** One leather registrant on Registered Players (ACC). Skill ratings are tennis-only. */
export function LeatherRegisteredPlayerListCard({
  player,
  onPress,
}: LeatherRegisteredPlayerListCardProps): React.ReactElement {
  const playerTypeLabel = formatPlayerType(player.playerType);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="overflow-hidden rounded-control border border-outline-variant/30 bg-surface-container-lowest p-4 active:opacity-90"
    >
      <View className="flex-row items-center gap-4">
        <PlayerAvatar
          firstName={player.firstName}
          profilePhotoUrl={player.profilePhotoUrl}
          size="md"
          shape="circle"
        />
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold text-lg text-on-surface" numberOfLines={1}>
            {player.firstName} {player.lastName}
          </Text>
          {player.centerName || playerTypeLabel ? (
            <View className="mt-1 flex-row items-center gap-2">
              {player.centerName ? (
                <Text
                  className="min-w-0 flex-1 font-sans text-sm text-on-surface-variant"
                  numberOfLines={1}
                >
                  {player.centerName}
                </Text>
              ) : (
                <View className="min-w-0 flex-1" />
              )}
              {playerTypeLabel ? (
                <Text
                  className="shrink-0 font-sans-medium text-sm text-primary"
                  numberOfLines={1}
                >
                  {playerTypeLabel}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

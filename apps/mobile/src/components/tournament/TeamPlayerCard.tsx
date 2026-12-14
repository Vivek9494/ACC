import type { TeamDetailPlayerRow } from '@acc/types';
import { formatCanadianMobileForDisplay } from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';
import { colors } from '@/theme/colors';

import { copyTextToClipboard } from '../../lib/copy-text';
import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { OverflowMenu, type OverflowMenuAction } from '../ui/OverflowMenu';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';

export interface TeamPlayerCardProps {
  player: TeamDetailPlayerRow;
  showViewProfile: boolean;
  onViewProfile: () => void;
  menuActions?: OverflowMenuAction[];
  menuBusy?: boolean;
}

function RoleBadge({ label }: { label: string }): React.ReactElement {
  return (
    <View className="flex-row items-center gap-1">
      <MaterialIcons name="verified" size={14} color={colors.secondary} />
      <Text className="font-sans-semibold text-xs text-on-surface-variant">{label}</Text>
    </View>
  );
}

function MobileNumberLink({ mobileNumber }: { mobileNumber: string }): React.ReactElement {
  const display = formatCanadianMobileForDisplay(mobileNumber);
  return (
    <Pressable
      onPress={() => void Linking.openURL(`tel:${mobileNumber}`)}
      onLongPress={() => void copyTextToClipboard(mobileNumber)}
      accessibilityRole="link"
      accessibilityLabel={`Call ${display}`}
      accessibilityHint="Long press to copy number"
      hitSlop={4}
    >
      <Text className="font-sans text-sm text-primary" numberOfLines={1}>
        {display}
      </Text>
    </Pressable>
  );
}

/** One roster player on the Team Detail screen. */
export function TeamPlayerCard({
  player,
  showViewProfile,
  onViewProfile,
  menuActions = [],
  menuBusy = false,
}: TeamPlayerCardProps): React.ReactElement {
  const hasRoles =
    player.isCaptain || player.isViceCaptain || player.isManager || player.isWicketKeeper;
  const displayName = `${player.firstName} ${player.lastName}`;
  const showMenu = menuActions.length > 0;

  const body = (
    <View className="flex-row items-center gap-2">
      <PlayerAvatar
        firstName={player.firstName}
        profilePhotoUrl={player.profilePhotoUrl}
        shape="circle"
      />
      <View className="min-w-0 flex-1 justify-center gap-0.5 pr-1">
        <Text
          className="font-sans-bold text-base text-on-surface"
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {displayName}
        </Text>
        {player.mobileNumber ? (
          <MobileNumberLink mobileNumber={player.mobileNumber} />
        ) : null}
        {hasRoles ? (
          <View className="flex-row flex-wrap gap-x-2 gap-y-0.5">
            {player.isCaptain ? <RoleBadge label="Captain" /> : null}
            {player.isViceCaptain ? <RoleBadge label="Vice-Captain" /> : null}
            {player.isManager ? <RoleBadge label="Manager" /> : null}
            {player.isWicketKeeper ? <RoleBadge label="WK" /> : null}
          </View>
        ) : null}
      </View>

      {menuBusy ? (
        <View className="h-9 w-9 items-center justify-center">
          <ActivityIndicator size="small" color={colors.textMuted} />
        </View>
      ) : showMenu ? (
        <OverflowMenu
          actions={menuActions}
          accessibilityLabel={`More options for ${displayName}`}
          iconColor={FIELD_ORANGE}
          triggerVariant="plain"
        />
      ) : null}
    </View>
  );

  if (showViewProfile) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View profile for ${displayName}`}
        onPress={onViewProfile}
        className="overflow-hidden rounded-control border border-outline-variant bg-surface-container-lowest p-3 active:opacity-80"
      >
        {body}
      </Pressable>
    );
  }

  return (
    <View className="overflow-hidden rounded-control border border-outline-variant bg-surface-container-lowest p-3">
      {body}
    </View>
  );
}

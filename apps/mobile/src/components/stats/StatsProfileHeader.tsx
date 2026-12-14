import { formatPlayerProfileDisplayName } from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';
import { MarqueeText } from '../ui/MarqueeText';
import { ProfileAvatarLarge } from '../ui/ProfileAvatarLarge';

export interface StatsProfileHeaderProps {
  firstName: string;
  lastName: string;
  profilePhotoUrl?: string | null;
}

/**
 * Stats tab top profile — large round photo on an orange ring + bold name.
 * Does not include badges, cover, or other player-profile chrome.
 */
export function StatsProfileHeader({
  firstName,
  lastName,
  profilePhotoUrl,
}: StatsProfileHeaderProps): React.ReactElement {
  const displayName = formatPlayerProfileDisplayName(firstName, lastName);

  return (
    <View style={styles.root}>
      <ProfileAvatarLarge
        firstName={firstName}
        lastName={lastName}
        profilePhotoUrl={profilePhotoUrl}
      />
      <MarqueeText
        text={displayName}
        align="left"
        style={styles.name}
        containerStyle={styles.nameShell}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
  nameShell: {
    alignSelf: 'stretch',
  },
  name: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 28,
    lineHeight: 34,
    color: palette.navy,
    letterSpacing: -0.3,
  },
});

import type { AdminUserDetail } from '@acc/types';
import { formatPlayerProfileDisplayName } from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { MarqueeText } from '../ui/MarqueeText';
import { ProfileAvatarLarge } from '../ui/ProfileAvatarLarge';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { palette } from '@/theme/colors';

export interface AdminUserProfileHeaderProps {
  user: AdminUserDetail;
  onEdit?: () => void;
}

/**
 * Admin user detail header — My Stats-style large avatar + name.
 * No cover banner, white card, or role/center chips under the name.
 */
export function AdminUserProfileHeader({
  user,
  onEdit,
}: AdminUserProfileHeaderProps): React.ReactElement {
  const displayName = formatPlayerProfileDisplayName(user.firstName, user.lastName);

  return (
    <View>
      <View style={styles.topRow}>
        <ProfileAvatarLarge
          firstName={user.firstName}
          lastName={user.lastName}
          profilePhotoUrl={user.profilePhotoUrl}
        />
        {onEdit ? (
          <Pressable
            onPress={onEdit}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit user profile"
            className="active:opacity-70"
            style={styles.editButton}
          >
            <Ionicons name="pencil" size={18} color={FIELD_ORANGE} />
          </Pressable>
        ) : null}
      </View>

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
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  editButton: {
    marginTop: 4,
  },
  nameShell: {
    alignSelf: 'stretch',
    marginTop: 16,
  },
  name: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 28,
    lineHeight: 34,
    color: palette.navy,
    letterSpacing: -0.3,
  },
});

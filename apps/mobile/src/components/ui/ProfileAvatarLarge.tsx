import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { resolveMediaDisplayUrl } from '../../lib/media-url';
import { palette } from '@/theme/colors';
import { Text } from '@acc/ui';

const PHOTO_OUTER = 96;
const PHOTO_INNER = 90;
const RING = (PHOTO_OUTER - PHOTO_INNER) / 2;

export interface ProfileAvatarLargeProps {
  firstName: string;
  lastName: string;
  profilePhotoUrl?: string | null;
  /** Accessibility label; defaults to "{name} profile photo". */
  accessibilityLabel?: string;
}

function initialsFor(firstName: string, lastName: string): string {
  const first = firstName.trim().slice(0, 1);
  const last = lastName.trim().slice(0, 1);
  return `${first}${last}`.toUpperCase() || 'U';
}

/**
 * Large round profile photo on an orange ring — My Stats + admin user detail headers.
 * Outer 96px #FF7A0F, 3px white inner ring, 90px photo / white initials.
 */
export function ProfileAvatarLarge({
  firstName,
  lastName,
  profilePhotoUrl,
  accessibilityLabel,
}: ProfileAvatarLargeProps): React.ReactElement {
  const resolvedUrl = resolveMediaDisplayUrl(profilePhotoUrl);
  const [imageFailed, setImageFailed] = useState(false);
  const initials = initialsFor(firstName, lastName);
  const a11y =
    accessibilityLabel ??
    `${`${firstName} ${lastName}`.trim() || 'User'} profile photo`;

  useEffect(() => {
    setImageFailed(false);
  }, [resolvedUrl]);

  const showPhoto = Boolean(resolvedUrl && !imageFailed);

  return (
    <View style={styles.photoGlow}>
      <View style={styles.photoInner}>
        {showPhoto && resolvedUrl ? (
          <Image
            source={{ uri: resolvedUrl }}
            style={styles.photoImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            accessibilityLabel={a11y}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.initialsFill} accessibilityLabel={a11y}>
            <Text style={styles.initials}>{initials}</Text>
          </View>
        )}
      </View>
      <View pointerEvents="none" style={styles.whiteRing} />
    </View>
  );
}

const styles = StyleSheet.create({
  photoGlow: {
    width: PHOTO_OUTER,
    height: PHOTO_OUTER,
    borderRadius: PHOTO_OUTER / 2,
    backgroundColor: palette.orange,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.orange,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  photoInner: {
    width: PHOTO_INNER,
    height: PHOTO_INNER,
    borderRadius: PHOTO_INNER / 2,
    overflow: 'hidden',
    backgroundColor: palette.orange,
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  whiteRing: {
    position: 'absolute',
    top: RING,
    left: RING,
    width: PHOTO_INNER,
    height: PHOTO_INNER,
    borderRadius: PHOTO_INNER / 2,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  initialsFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 32,
    lineHeight: 38,
    color: '#FFFFFF',
  },
});

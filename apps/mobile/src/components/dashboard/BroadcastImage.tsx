import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { resolveMediaDisplayUrl } from '../../lib/media-url';

export interface BroadcastImageProps {
  imageUrl: string;
  height: number;
  className?: string;
  resizeMode?: 'cover' | 'contain' | 'stretch';
  containerClassName?: string;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Broadcast image with API-host rewrite (dev localhost → device LAN) and load error logging. */
export function BroadcastImage({
  imageUrl,
  height,
  className,
  resizeMode = 'cover',
  containerClassName,
  containerStyle,
  accessibilityLabel = 'Broadcast image',
}: BroadcastImageProps): React.ReactElement | null {
  const resolvedUri = resolveMediaDisplayUrl(imageUrl);
  const [failed, setFailed] = useState(false);

  if (!resolvedUri || failed) {
    if (failed) {
      return null;
    }
    console.warn('[ACC] Broadcast image URL could not be resolved', { imageUrl });
    return null;
  }

  return (
    <View className={containerClassName} style={[{ width: '100%', height }, containerStyle]}>
      <Image
        source={{ uri: resolvedUri }}
        style={{ width: '100%', height }}
        className={className}
        contentFit={resizeMode === 'stretch' ? 'fill' : resizeMode}
        cachePolicy="memory-disk"
        accessibilityLabel={accessibilityLabel}
        onError={() => {
          console.warn('[ACC] Broadcast image failed to load', {
            imageUrl,
            resolvedUri,
          });
          setFailed(true);
        }}
      />
    </View>
  );
}

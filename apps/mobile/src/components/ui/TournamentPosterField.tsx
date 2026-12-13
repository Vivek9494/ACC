import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { colors } from '@/theme/colors';

import { pickImage, tournamentPosterPickOptions, type PickedImageFile } from '../../lib/imagePicker';
import { resolveMediaDisplayUrl } from '../../lib/media-url';
import { ERROR_BORDER_CLASS, FIELD_ORANGE, INPUT_SHADOW_STYLE, labelClassName } from './fieldStyles';
import { FormErrorText } from './FormErrorText';
import { Text } from './Text';

export interface TournamentPosterFieldProps {
  uri: string | null;
  uploading?: boolean;
  onFilePicked: (file: PickedImageFile) => void | Promise<void>;
  onPickError?: (message: string) => void;
  error?: string;
}

/** Dashed upload card for tournament poster (JPEG, 16:9 crop, max 5MB). */
export function TournamentPosterField({
  uri,
  uploading = false,
  onFilePicked,
  onPickError,
  error,
}: TournamentPosterFieldProps): React.ReactElement {
  async function pick(): Promise<void> {
    const result = await pickImage(tournamentPosterPickOptions());
    if (result === null) {
      return;
    }
    if (!result.ok) {
      onPickError?.(result.error);
      return;
    }
    await onFilePicked(result.file);
  }

  const borderClass = error ? ERROR_BORDER_CLASS : 'border-primary/40';
  const displayUri = uri ? (resolveMediaDisplayUrl(uri) ?? uri) : null;

  return (
    <View className="gap-2">
      <Text className={labelClassName()}>Tournament Poster</Text>
      <Pressable
        onPress={() => void pick()}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel="Upload tournament poster"
        className={`relative w-full overflow-hidden rounded-control border-2 border-dashed bg-primary-50/40 ${borderClass} ${uploading ? 'opacity-70' : ''} ${displayUri ? '' : 'items-center justify-center gap-2 px-4 py-8'}`}
      >
        {displayUri ? (
          <>
            {/* Live preview — mini card shell with 16:9 banner */}
            <View
              className="overflow-hidden rounded-control border border-[#DCEBEE] bg-white"
              style={INPUT_SHADOW_STYLE}
            >
              <Image
                source={{ uri: displayUri }}
                style={{ width: '100%', aspectRatio: 16 / 9 }}
                contentFit="cover"
                contentPosition="center"
                cachePolicy="memory-disk"
                transition={200}
                accessibilityIgnoresInvertColors
                onError={() => {
                  if (__DEV__) {
                    console.warn('[TournamentPosterField] poster failed to load', {
                      uri: displayUri.slice(0, 160),
                    });
                  }
                }}
              />
              <View className="gap-1 px-3 py-2.5">
                <Text className="font-sans-semibold text-sm text-on-surface">Preview</Text>
                <Text className="font-sans text-xs text-text-muted">
                  How the banner will look on tournament cards
                </Text>
              </View>
            </View>
            {uploading ? (
              <View className="absolute inset-0 items-center justify-center rounded-control bg-black/30">
                <ActivityIndicator color={colors.textInverse} />
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Ionicons name="cloud-upload-outline" size={32} color={FIELD_ORANGE} />
            <Text className="font-sans-semibold text-sm text-on-surface">Tap to upload poster</Text>
            <Text className="font-sans text-xs text-on-surface-variant">JPEG · 16:9 crop</Text>
          </>
        )}
      </Pressable>
      <Text
        className="font-sans"
        style={{ color: '#4F7393', fontSize: 13, lineHeight: 18 }}
      >
        Recommended: 1200 × 675 px (16:9). Keep faces near the centre.
      </Text>
      {uploading ? (
        <Text className="font-sans text-sm text-on-surface-variant">Uploading poster…</Text>
      ) : null}
      <FormErrorText>{error}</FormErrorText>
    </View>
  );
}

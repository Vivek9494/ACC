import {
  BROADCAST_VALIDATION_MESSAGES,
  isValidBroadcastContent,
  type AdminBroadcastView,
} from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image as RNImage, Pressable, View, type LayoutChangeEvent } from 'react-native';

import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { TextInput } from '../ui/TextInput';
import { CARD_SHADOW } from '../ui/AccentGradientFill';
import { FIELD_ORANGE, INPUT_SHADOW_STYLE, labelClassName } from '../ui/fieldStyles';
import {
  ApiRequestError,
  getAdminBroadcast,
  postBroadcast,
  removeActiveBroadcast,
} from '@acc/api-client';
import { uploadBroadcastImage } from '../../lib/imageUpload';
import { broadcastImagePickOptions, ensureUploadableUri, pickImage, type PickedImageFile } from '../../lib/imagePicker';
import { getUploadLimits } from '../../lib/upload-limits';

const BROADCAST_PREVIEW_MAX_HEIGHT = 420;
const BROADCAST_PREVIEW_BG = '#F5FEFE';
const BROADCAST_PREVIEW_BORDER = '#DCEBEE';
const CLEAR_IMAGE_BUTTON_BG = 'rgba(1, 64, 109, 0.6)';

export interface AdminBroadcastSectionProps {
  onPosted?: () => void;
}

/** Fixed post form — message, optional image, Post broadcast. */
export function AdminBroadcastSection({ onPosted }: AdminBroadcastSectionProps): React.ReactElement {
  const [activeBroadcast, setActiveBroadcast] = useState<AdminBroadcastView | null>(null);
  const [text, setText] = useState('');
  const [image, setImage] = useState<PickedImageFile | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [previewWidth, setPreviewWidth] = useState(0);
  const [resolvedImageSize, setResolvedImageSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadActive = useCallback(async () => {
    try {
      setActiveBroadcast(await getAdminBroadcast());
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load current broadcast.');
    }
  }, []);

  useEffect(() => {
    void loadActive();
  }, [loadActive]);

  useEffect(() => {
    if (!image?.uri) {
      setResolvedImageSize(null);
      return;
    }
    if (
      image.width != null &&
      image.width > 0 &&
      image.height != null &&
      image.height > 0
    ) {
      setResolvedImageSize({ width: image.width, height: image.height });
      return;
    }

    let cancelled = false;
    RNImage.getSize(
      image.uri,
      (width, height) => {
        if (!cancelled && width > 0 && height > 0) {
          setResolvedImageSize({ width, height });
        }
      },
      () => {
        if (!cancelled) {
          setResolvedImageSize(null);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [image]);

  const previewLayout = useMemo(() => {
    if (!resolvedImageSize || previewWidth <= 0) {
      return null;
    }
    const naturalHeight =
      previewWidth / (resolvedImageSize.width / resolvedImageSize.height);
    const capped = naturalHeight > BROADCAST_PREVIEW_MAX_HEIGHT;
    return {
      height: capped ? BROADCAST_PREVIEW_MAX_HEIGHT : naturalHeight,
      contentFit: capped ? ('contain' as const) : ('cover' as const),
      capped,
    };
  }, [previewWidth, resolvedImageSize]);

  function onPreviewLayout(event: LayoutChangeEvent): void {
    const nextWidth = event.nativeEvent.layout.width;
    setPreviewWidth((prev) => (prev === nextWidth ? prev : nextWidth));
  }

  async function pickImageFile(): Promise<void> {
    const limits = await getUploadLimits();
    const result = await pickImage(broadcastImagePickOptions(limits));
    if (result === null) {
      return;
    }
    if (!result.ok) {
      setImageError(result.error);
      return;
    }
    setImageError(null);
    setImage(result.file);
  }

  function clearImage(): void {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setImage(null);
    setImageError(null);
    setResolvedImageSize(null);
  }

  async function onPost(): Promise<void> {
    if (!isValidBroadcastContent(text, image != null)) {
      setError(BROADCAST_VALIDATION_MESSAGES.contentRequired);
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      let imageStorageKey: string | null = null;
      if (image) {
        const uploadUri = await ensureUploadableUri(image.uri, 'broadcast-image');
        const uploaded = await uploadBroadcastImage(uploadUri, image.sizeBytes ?? 0);
        imageStorageKey = uploaded.storageKey;
      }
      await postBroadcast(text, imageStorageKey);
      setText('');
      setImage(null);
      setSuccess('Broadcast posted. It will show on all dashboards for 24 hours.');
      await loadActive();
      onPosted?.();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not post broadcast.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onRemove(): Promise<void> {
    setRemoving(true);
    setError(null);
    setSuccess(null);
    try {
      await removeActiveBroadcast();
      setActiveBroadcast(null);
      setSuccess('Broadcast removed.');
      onPosted?.();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not remove broadcast.');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <View>
      <TextInput
        label="Message (optional if image is set)"
        value={text}
        onChangeText={setText}
        placeholder="Write your announcement…"
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />

      <View className="mt-4 gap-2">
        <Text className={labelClassName('brand')}>Image (optional if message is set)</Text>
        {image?.uri ? (
          <Pressable
            onPress={() => void pickImageFile()}
            onLayout={onPreviewLayout}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Change broadcast image"
            className="w-full overflow-hidden rounded-control active:opacity-90"
            style={[
              CARD_SHADOW,
              {
                borderWidth: 1,
                borderColor: BROADCAST_PREVIEW_BORDER,
                borderRadius: 15,
                height: previewLayout?.height ?? BROADCAST_PREVIEW_MAX_HEIGHT * 0.5,
                backgroundColor: previewLayout?.capped ? BROADCAST_PREVIEW_BG : undefined,
              },
            ]}
          >
            <View className="h-full w-full overflow-hidden" style={{ borderRadius: 15 }}>
              <Image
                source={{ uri: image.uri }}
                style={{ width: '100%', height: '100%' }}
                contentFit={previewLayout?.contentFit ?? 'contain'}
                contentPosition="center"
                cachePolicy="memory-disk"
                transition={150}
                accessible={false}
              />
            </View>
            <Pressable
              onPress={clearImage}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Remove image"
              hitSlop={6}
              className="absolute items-center justify-center active:opacity-80"
              style={{
                top: 10,
                right: 10,
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: CLEAR_IMAGE_BUTTON_BG,
                zIndex: 2,
              }}
            >
              <View className="h-4 w-4 items-center justify-center">
                <View
                  style={{
                    position: 'absolute',
                    width: 12,
                    height: 2,
                    borderRadius: 1,
                    backgroundColor: '#FFFFFF',
                    transform: [{ rotate: '45deg' }],
                  }}
                />
                <View
                  style={{
                    position: 'absolute',
                    width: 12,
                    height: 2,
                    borderRadius: 1,
                    backgroundColor: '#FFFFFF',
                    transform: [{ rotate: '-45deg' }],
                  }}
                />
              </View>
            </Pressable>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => void pickImageFile()}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Choose broadcast image"
            className="items-center justify-center rounded-control border-2 border-dashed border-outline-variant bg-surface-container-lowest px-4 py-8 active:opacity-90"
            style={INPUT_SHADOW_STYLE}
          >
            <Ionicons name="image-outline" size={32} color={FIELD_ORANGE} />
            <Text className="mt-2 font-sans text-sm text-on-surface-variant">Tap to choose an image</Text>
          </Pressable>
        )}
        {imageError ? <Text className="font-sans text-sm text-primary">{imageError}</Text> : null}
      </View>

      {error ? <Text className="mt-2 font-sans text-sm text-primary">{error}</Text> : null}
      {success ? <Text className="mt-2 font-sans text-sm text-secondary">{success}</Text> : null}

      <View className="mt-5 gap-4">
        <Button
          variant="primary"
          className=""
          label={submitting ? 'Posting…' : 'Post broadcast'}
          disabled={submitting || removing}
          onPress={() => void onPost()}
        />

        {activeBroadcast ? (
          <Button
            variant="tertiary"
            className=""
            label={removing ? 'Removing…' : 'Remove active broadcast'}
            disabled={removing || submitting}
            onPress={() => void onRemove()}
          />
        ) : null}
      </View>
    </View>
  );
}

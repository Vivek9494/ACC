import type { ReactElement } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '../ui/Text';

export type ScoringSaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; label: string }
  | { kind: 'saved'; label: string }
  | { kind: 'failed'; label: string; message: string };

export function ScoringSaveStatusBar({
  status,
  onRetry,
  onDiscard,
}: {
  status: ScoringSaveStatus;
  onRetry: () => void;
  onDiscard: () => void;
}): ReactElement | null {
  if (status.kind === 'idle') return null;

  if (status.kind === 'saving') {
    return (
      <View
        className="rounded-control bg-surface-container-low px-3 py-1.5"
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <Text className="font-sans-semibold text-caption text-on-surface">
          Saving {status.label}…
        </Text>
      </View>
    );
  }

  if (status.kind === 'saved') {
    return (
      <View
        className="rounded-control border border-teal bg-teal-100 px-3 py-1.5"
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <Text className="font-sans-semibold text-caption text-text">
          Saved {status.label}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-1.5 rounded-control bg-error-container px-3 py-2">
      <Text className="font-sans-semibold text-caption text-error">
        Not saved — {status.label}. {status.message}
      </Text>
      <View className="flex-row gap-2">
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry save"
          className="h-8 items-center justify-center rounded-control bg-primary px-3"
        >
          <Text className="font-sans-semibold text-caption text-text">Retry</Text>
        </Pressable>
        <Pressable
          onPress={onDiscard}
          accessibilityRole="button"
          accessibilityLabel="Discard unsaved ball"
          className="h-8 items-center justify-center rounded-control border border-secondary px-3"
        >
          <Text className="font-sans-semibold text-caption text-secondary">Discard</Text>
        </Pressable>
      </View>
    </View>
  );
}

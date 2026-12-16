import { Animated } from 'react-native';

import { MAX_SUBSTITUTES, PLAYING_XI_SIZE } from '@acc/types';

export const PLAYING_XI_FULL_TOAST = 'Playing 11 is full. Uncheck a player first.';
export const SUBSTITUTES_FULL_TOAST = 'Only 2 substitutes allowed.';

/** Red-tint banner when saved/draft counts exceed hard limits. */
export function playingXiOverLimitNotice(
  playingXiCount: number,
  substituteCount: number,
): string | null {
  if (playingXiCount > PLAYING_XI_SIZE) {
    const extra = playingXiCount - PLAYING_XI_SIZE;
    return `You've selected ${playingXiCount} players for the Playing 11. Remove ${extra} to continue.`;
  }
  if (substituteCount > MAX_SUBSTITUTES) {
    const extra = substituteCount - MAX_SUBSTITUTES;
    return `You've selected ${substituteCount} substitutes. Remove ${extra} to continue.`;
  }
  return null;
}

/** Confirm CTA copy while counts are wrong; null when counts are valid. */
export function playingXiConfirmDisabledLabel(
  playingXiCount: number,
  substituteCount: number,
): string | null {
  if (playingXiCount < PLAYING_XI_SIZE) {
    const missing = PLAYING_XI_SIZE - playingXiCount;
    return `Select ${missing} more player${missing === 1 ? '' : 's'}`;
  }
  if (playingXiCount > PLAYING_XI_SIZE) {
    const extra = playingXiCount - PLAYING_XI_SIZE;
    return `Remove ${extra} player${extra === 1 ? '' : 's'}`;
  }
  if (substituteCount > MAX_SUBSTITUTES) {
    const extra = substituteCount - MAX_SUBSTITUTES;
    return `Remove ${extra} substitute${extra === 1 ? '' : 's'}`;
  }
  return null;
}

export function isPlayingXiSelectionValid(
  playingXiCount: number,
  substituteCount: number,
): boolean {
  return (
    playingXiCount === PLAYING_XI_SIZE && substituteCount <= MAX_SUBSTITUTES
  );
}

/** Brief horizontal shake for a counter chip. */
export function shakePlayingXiCounter(axis: Animated.Value): void {
  axis.setValue(0);
  Animated.sequence([
    Animated.timing(axis, { toValue: 8, duration: 40, useNativeDriver: true }),
    Animated.timing(axis, { toValue: -8, duration: 40, useNativeDriver: true }),
    Animated.timing(axis, { toValue: 6, duration: 40, useNativeDriver: true }),
    Animated.timing(axis, { toValue: -6, duration: 40, useNativeDriver: true }),
    Animated.timing(axis, { toValue: 0, duration: 40, useNativeDriver: true }),
  ]).start();
}

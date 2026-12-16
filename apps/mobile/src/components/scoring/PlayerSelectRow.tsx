import { Ionicons } from '@expo/vector-icons';
import { memo, type ReactElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { CARD_ELEVATION_STYLE } from '../ui/Card';
import { EditEmojiButton } from '../ui/EditEmojiButton';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';

function SelectionIndicator({ selected }: { selected: boolean }): ReactElement {
  if (selected) {
    return (
      <View className="rounded-full bg-primary-container p-1">
        <Ionicons name="checkmark-circle" size={20} color={FIELD_ORANGE} />
      </View>
    );
  }
  return <View className="h-6 w-6 rounded-full border-2 border-outline-variant" />;
}

export interface PlayerSelectRowProps {
  userId: string;
  firstName: string;
  lastName: string;
  profilePhotoUrl?: string | null;
  /** Secondary line under the name (role / figures / status). */
  subtitle: ReactNode;
  selectable: boolean;
  selected: boolean;
  onPress: (userId: string) => void;
  onEdit?: () => void;
  editAccessibilityLabel?: string;
  /**
   * `elevated` — soft card shadow (default).
   * `border` — border only, for dense lists that animate (wicket sheet).
   */
  chrome?: 'elevated' | 'border';
}

/**
 * Shared Select Batsman / Select Bowler player row — square avatar, radio,
 * optional edit. Shell is non-pressable so the edit control is not nested.
 */
export const PlayerSelectRow = memo(function PlayerSelectRow({
  userId,
  firstName,
  lastName,
  profilePhotoUrl,
  subtitle,
  selectable,
  selected,
  onPress,
  onEdit,
  editAccessibilityLabel,
  chrome = 'elevated',
}: PlayerSelectRowProps): ReactElement {
  const disabled = !selectable;
  const highlighted = selected && selectable;
  const displayName = `${firstName} ${lastName}`.trim();
  const chromeStyle: ViewStyle | undefined =
    chrome === 'border' ? styles.borderOnly : CARD_ELEVATION_STYLE;

  return (
    <View
      className={[
        'flex-row items-center gap-3 rounded-control border bg-surface p-2',
        highlighted ? 'border-2 border-primary bg-primary-container' : 'border-outline-variant',
        disabled ? 'opacity-50' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={chromeStyle}
    >
      <Pressable
        onPress={disabled ? undefined : () => onPress(userId)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`Select ${displayName}`}
        accessibilityState={{ selected, disabled }}
        className="min-w-0 flex-1 flex-row items-center gap-3 active:opacity-90"
      >
        <PlayerAvatar
          firstName={firstName}
          profilePhotoUrl={profilePhotoUrl}
          size="md"
          shape="square"
        />
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold text-base text-on-surface">{displayName}</Text>
          {typeof subtitle === 'string' || typeof subtitle === 'number' ? (
            <Text className="mt-0.5 font-sans text-sm text-on-surface-variant">{subtitle}</Text>
          ) : (
            subtitle
          )}
        </View>
        <SelectionIndicator selected={selected} />
      </Pressable>
      {onEdit ? (
        <EditEmojiButton
          onPress={onEdit}
          accessibilityLabel={editAccessibilityLabel ?? `Edit player name for ${displayName}`}
          className="shrink-0"
        />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  borderOnly: {
    shadowOpacity: 0,
    elevation: 0,
  },
});

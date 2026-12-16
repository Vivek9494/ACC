import { Pressable, Text as RNText, View } from 'react-native';

/** Pencil with emoji presentation (U+270F U+FE0F) — same as team ⋮ Edit. */
export const EDIT_EMOJI = '\u270F\uFE0F';

/** Circular control diameter. */
const EDIT_CIRCLE = 28;
/** Expand circle to ≥44×44 tap target. */
const EDIT_HIT_SLOP = Math.ceil((44 - EDIT_CIRCLE) / 2);

export interface EditEmojiButtonProps {
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  /** Extra NativeWind classes on the pressable (e.g. shrink-0). */
  className?: string;
}

/** Colour ✏️ in a circle — visual only; label carries the action for a11y. */
export function EditEmojiButton({
  onPress,
  accessibilityLabel,
  disabled = false,
  className,
}: EditEmojiButtonProps): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={EDIT_HIT_SLOP}
      className={`items-center justify-center rounded-full bg-surface-container-high active:opacity-70 ${className ?? ''}`.trim()}
      style={{ width: EDIT_CIRCLE, height: EDIT_CIRCLE }}
    >
      <View
        accessible={false}
        importantForAccessibility="no"
        style={{
          width: 16,
          height: 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <RNText
          accessible={false}
          importantForAccessibility="no"
          style={{ fontSize: 10, lineHeight: 14, textAlign: 'center' }}
        >
          {EDIT_EMOJI}
        </RNText>
      </View>
    </Pressable>
  );
}

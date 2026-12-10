import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { Text } from './Text';

export interface DialogProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
  /** Actions row under the body (buttons). */
  footer?: ReactNode;
  /** When false, backdrop taps do not call onClose. Default true. */
  dismissOnBackdrop?: boolean;
}

/**
 * Shared centered modal shell — dimmed backdrop, surface card, optional title + footer.
 * Domain dialogs supply body and footer; do not invent a second Modal chrome.
 */
export function Dialog({
  visible,
  title,
  onClose,
  children,
  footer,
  dismissOnBackdrop = true,
}: DialogProps): React.ReactElement {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        className="flex-1 items-center justify-center bg-black/40 px-4"
        onPress={dismissOnBackdrop ? onClose : undefined}
        accessibilityRole={dismissOnBackdrop ? 'button' : undefined}
        accessibilityLabel={dismissOnBackdrop ? 'Dismiss' : undefined}
      >
        <Pressable
          className="w-full max-w-sm overflow-hidden rounded-control bg-surface"
          style={INPUT_SHADOW_STYLE}
          onPress={(event) => event.stopPropagation()}
        >
          {title ? (
            <View className="border-b border-outline-variant px-4 py-3">
              <Text className="font-sans-bold text-lg text-on-surface">{title}</Text>
            </View>
          ) : null}
          <View className="gap-3 p-4">
            {children}
            {footer ? <View className="gap-2">{footer}</View> : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

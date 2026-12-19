import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@acc/ui';

export interface BottomSheetProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** When false, backdrop taps do not call onClose. Default true. */
  dismissOnBackdrop?: boolean;
}

/**
 * Shared slide-up sheet — dimmed backdrop, rounded top surface, optional title + footer.
 * Prefer this over a one-off Modal for pickers and short action lists.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  children,
  footer,
  dismissOnBackdrop = true,
}: BottomSheetProps): React.ReactElement {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 justify-end bg-scrim"
        onPress={dismissOnBackdrop ? onClose : undefined}
        accessibilityRole={dismissOnBackdrop ? 'button' : undefined}
        accessibilityLabel={dismissOnBackdrop ? 'Dismiss' : undefined}
      >
        <Pressable
          className="rounded-t-control bg-surface"
          onPress={(event) => event.stopPropagation()}
        >
          <SafeAreaView edges={['bottom']}>
            {title ? (
              <View className="border-b border-outline-variant/20 px-4 py-3">
                <Text className="font-sans-semibold text-base text-on-surface">{title}</Text>
              </View>
            ) : null}
            <View className="px-4 py-3">{children}</View>
            {footer ? <View className="gap-2 border-t border-outline-variant/20 px-4 py-3">{footer}</View> : null}
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

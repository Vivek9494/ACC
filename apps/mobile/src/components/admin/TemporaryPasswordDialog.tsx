import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FIELD_ORANGE } from '@/components/ui/fieldStyles';
import { copyTextToClipboard } from '@/lib/copy-text';
import { Text } from '@/components/ui/Text';

export interface TemporaryPasswordDialogProps {
  visible: boolean;
  temporaryPassword: string;
  onDismiss: () => void;
}

/**
 * One-time admin dialog showing a generated temporary password. The value is
 * never retrievable after dismiss — copy is the admin's only chance to save it.
 */
export function TemporaryPasswordDialog({
  visible,
  temporaryPassword,
  onDismiss,
}: TemporaryPasswordDialogProps): React.ReactElement {
  const [copied, setCopied] = useState(false);

  const onCopy = useCallback(async () => {
    await copyTextToClipboard(temporaryPassword);
    setCopied(true);
  }, [temporaryPassword]);

  const dismiss = useCallback(() => {
    setCopied(false);
    onDismiss();
  }, [onDismiss]);

  return (
    <Dialog
      visible={visible}
      onClose={dismiss}
      footer={
        <>
          <Button
            onPress={() => void onCopy()}
            textClassName="font-sans-semibold text-sm"
            label={copied ? 'Copied' : 'Copy password'}
          />
          <Button
            onPress={dismiss}
            variant="tertiary"
            textClassName="font-sans-semibold text-sm"
            label="Done"
          />
        </>
      }
    >
      <View className="items-center gap-3">
        <View className="w-14 items-center justify-center rounded-full bg-primary-container">
          <Ionicons name="key-outline" size={36} color={FIELD_ORANGE} />
        </View>
        <Text className="text-center font-sans-bold text-xl text-on-surface">
          Temporary password
        </Text>
      </View>

      <View className="rounded-control bg-background px-4 py-3">
        <Text
          className="text-center font-sans-semibold text-lg tracking-wide text-on-surface"
          selectable
        >
          {temporaryPassword}
        </Text>
      </View>

      <Text className="text-center font-sans text-sm text-on-surface-variant">
        Share it with the user. It won&apos;t be shown again.
      </Text>
    </Dialog>
  );
}

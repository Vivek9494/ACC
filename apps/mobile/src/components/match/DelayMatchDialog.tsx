import { MATCH_DELAY_DURATION_OPTIONS } from '@acc/types';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { Text } from '../ui/Text';

export interface DelayMatchDialogProps {
  visible: boolean;
  working?: boolean;
  onClose: () => void;
  onApply: (delayMinutes: number) => Promise<void>;
}

/** Pre-live delay duration picker (§5.2). */
export function DelayMatchDialog({
  visible,
  working = false,
  onClose,
  onApply,
}: DelayMatchDialogProps): React.ReactElement {
  const [selectedMinutes, setSelectedMinutes] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedMinutes(null);
    }
  }, [visible]);

  const options = MATCH_DELAY_DURATION_OPTIONS.map((option) => ({
    value: String(option.value),
    label: option.label,
  }));

  return (
    <BottomSheet
      visible={visible}
      title="Delay Match"
      onClose={onClose}
      dismissOnBackdrop={!working}
      footer={
        <View className="flex-row gap-3">
          <Button
            label="Cancel"
            variant="tertiary"
            className="min-w-0 flex-1"
            disabled={working}
            onPress={onClose}
          />
          <Button
            label="Apply"
            className="min-w-0 flex-1"
            loading={working}
            disabled={working || selectedMinutes == null}
            onPress={() => void onApply(selectedMinutes!)}
          />
        </View>
      }
    >
      <View className="gap-4">
        <Text className="font-sans text-sm text-on-surface-variant">
          Add to the cumulative delay. The original start time is preserved.
        </Text>
        <Select
          label="Delayed By"
          placeholder="Select duration"
          value={selectedMinutes != null ? String(selectedMinutes) : null}
          options={options}
          onChange={(value) => setSelectedMinutes(Number(value))}
        />
      </View>
    </BottomSheet>
  );
}

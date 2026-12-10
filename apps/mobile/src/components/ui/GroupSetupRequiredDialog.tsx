import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { Button } from './Button';
import { Dialog } from './Dialog';
import { FIELD_ORANGE } from './fieldStyles';
import { Text } from './Text';

export interface GroupSetupRequiredDialogProps {
  visible: boolean;
  canCreateGroup: boolean;
  onCancel: () => void;
  onCreateGroup?: () => void;
}

/** Shown when Group Stage + Knockout is chosen but no groups exist yet. */
export function GroupSetupRequiredDialog({
  visible,
  canCreateGroup,
  onCancel,
  onCreateGroup,
}: GroupSetupRequiredDialogProps): React.ReactElement {
  const message = canCreateGroup
    ? 'Create Groups and add teams in the groups.'
    : 'Groups have not been set up for this tournament yet. Please check back later.';

  return (
    <Dialog
      visible={visible}
      onClose={onCancel}
      footer={
        <>
          {canCreateGroup ? (
            <Button label="Create Group" onPress={onCreateGroup} className="w-full" />
          ) : null}
          <Button
            variant="outline"
            label="Cancel"
            onPress={onCancel}
            className="w-full border-primary"
            textClassName="text-primary"
          />
        </>
      }
    >
      <View className="items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-container/20">
          <Ionicons name="people-outline" size={28} color={FIELD_ORANGE} />
        </View>
        <Text className="text-center font-sans-bold text-lg text-on-surface">Setup Required</Text>
        <Text className="text-center font-sans text-sm leading-5 text-on-surface-variant">
          {message}
        </Text>
      </View>
    </Dialog>
  );
}
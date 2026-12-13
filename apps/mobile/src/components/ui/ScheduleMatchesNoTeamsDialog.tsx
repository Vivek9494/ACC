import { scheduleMatchesGuardMessage } from '@acc/types';

import { Button } from './Button';
import { Dialog } from './Dialog';
import { Text } from './Text';

export interface ScheduleMatchesNoTeamsDialogProps {
  visible: boolean;
  teamCount: number;
  canCreateTeam: boolean;
  onCancel: () => void;
  onCreateTeam?: () => void;
}

/**
 * Shown when an organizer taps Schedule Matches but the tournament has fewer than two teams.
 */
export function ScheduleMatchesNoTeamsDialog({
  visible,
  teamCount,
  canCreateTeam,
  onCancel,
  onCreateTeam,
}: ScheduleMatchesNoTeamsDialogProps): React.ReactElement {
  const message = scheduleMatchesGuardMessage(teamCount, canCreateTeam);

  return (
    <Dialog
      visible={visible}
      title="Schedule Matches"
      onClose={onCancel}
      footer={
        <>
          {canCreateTeam ? (
            <Button label="Create Team" onPress={onCreateTeam} className="w-full" />
          ) : null}
          <Button
            variant="tertiary"
            label="Cancel"
            onPress={onCancel}
            className="w-full border-primary"
            textClassName="text-primary"
          />
        </>
      }
    >
      <Text className="font-sans text-sm leading-5 text-on-surface-variant">{message}</Text>
    </Dialog>
  );
}

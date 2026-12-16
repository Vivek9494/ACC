import {
  BATTING_HAND_LABELS,
  type BattingStyle,
  type BatsmanPickerPlayerRow,
  BatsmanPickerStatus,
} from '@acc/types';

import { PlayerSelectRow } from './PlayerSelectRow';
import { Text } from '../ui/Text';

function handLabel(battingStyle: string | null): string {
  if (battingStyle === 'RHB' || battingStyle === 'LHB') {
    return BATTING_HAND_LABELS[battingStyle as BattingStyle];
  }
  return 'Batsman';
}

function statusLine(row: BatsmanPickerPlayerRow): string {
  if (row.status === BatsmanPickerStatus.Out && row.dismissalText) {
    return row.dismissalText;
  }
  if (row.status === BatsmanPickerStatus.RetiredHurt && row.dismissalText) {
    return row.dismissalText;
  }
  return handLabel(row.battingStyle);
}

export interface BatsmanPickerRowProps {
  row: BatsmanPickerPlayerRow;
  onPress: (userId: string) => void;
  onEdit?: (row: BatsmanPickerPlayerRow) => void;
}

/** Select Batsman list row — shared {@link PlayerSelectRow} chrome. */
export function BatsmanPickerRow({ row, onPress, onEdit }: BatsmanPickerRowProps): React.ReactElement {
  const subtitle =
    row.status === BatsmanPickerStatus.AtCrease && row.runs !== null && row.balls !== null ? (
      <Text className="mt-0.5 font-sans text-sm text-on-surface-variant">
        {handLabel(row.battingStyle)} •{' '}
        <Text className="font-sans-semibold text-primary">
          {row.runs} ({row.balls})
        </Text>
      </Text>
    ) : (
      <Text className="mt-0.5 font-sans text-sm text-on-surface-variant">{statusLine(row)}</Text>
    );

  return (
    <PlayerSelectRow
      userId={row.userId}
      firstName={row.firstName}
      lastName={row.lastName}
      profilePhotoUrl={row.profilePhotoUrl}
      subtitle={subtitle}
      selectable={row.selectable}
      selected={row.selected}
      onPress={onPress}
      onEdit={row.isExternal && onEdit ? () => onEdit(row) : undefined}
      editAccessibilityLabel={`Edit player name for ${row.firstName} ${row.lastName}`.trim()}
    />
  );
}

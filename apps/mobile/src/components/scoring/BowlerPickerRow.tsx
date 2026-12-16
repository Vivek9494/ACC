import type { BowlerPickerPlayerRow } from '@acc/types';

import { PlayerSelectRow } from './PlayerSelectRow';
import { Text } from '../ui/Text';

function typeAndFiguresLine(row: BowlerPickerPlayerRow): string {
  if (row.figuresOmRw) {
    return `${row.bowlingTypeLabel} • ${row.figuresOmRw}`;
  }
  return row.bowlingTypeLabel;
}

export interface BowlerPickerRowProps {
  row: BowlerPickerPlayerRow;
  selectedBowlerId?: string | null;
  onPress: (userId: string) => void;
  onEdit?: (row: BowlerPickerPlayerRow) => void;
}

/** Select Bowler list row — same chrome/radio as {@link BatsmanPickerRow}. */
export function BowlerPickerRow({
  row,
  selectedBowlerId = null,
  onPress,
  onEdit,
}: BowlerPickerRowProps): React.ReactElement {
  const selected = row.userId === selectedBowlerId || (row.selected && row.selectable);

  const subtitle = (
    <>
      <Text className="mt-0.5 font-sans text-sm text-on-surface-variant">
        {typeAndFiguresLine(row)}
      </Text>
      {!row.selectable && row.ineligibilityHint ? (
        <Text className="mt-0.5 font-sans-semibold text-xs text-primary">
          {row.ineligibilityHint}
        </Text>
      ) : null}
    </>
  );

  return (
    <PlayerSelectRow
      userId={row.userId}
      firstName={row.firstName}
      lastName={row.lastName}
      profilePhotoUrl={row.profilePhotoUrl}
      subtitle={subtitle}
      selectable={row.selectable}
      selected={selected}
      onPress={onPress}
      onEdit={row.isExternal && onEdit ? () => onEdit(row) : undefined}
      editAccessibilityLabel={`Edit player name for ${row.firstName} ${row.lastName}`.trim()}
    />
  );
}

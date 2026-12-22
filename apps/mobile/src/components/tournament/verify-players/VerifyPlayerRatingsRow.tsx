import { formatRegistrationSkillRating } from '@acc/types';
import { View } from 'react-native';

import { Text } from '@acc/ui';

import type { RatingKey } from '../registered-player-filters';

function Stat({
  label,
  value,
  highlighted,
}: {
  label: string;
  value: number | null;
  highlighted: boolean;
}): React.ReactElement {
  return (
    <View className="min-w-[40px] shrink items-center">
      <Text
        variant="caption"
        className={`font-sans-semibold uppercase tracking-wider ${
          highlighted ? 'text-primary' : 'text-on-surface-variant/70'
        }`}
      >
        {label}
      </Text>
      <Text
        variant="body"
        className={`font-sans-bold text-primary ${highlighted ? 'underline' : ''}`}
      >
        {formatRegistrationSkillRating(value)}
      </Text>
    </View>
  );
}

/** Compact BAT / BOWL / FIELD row for Verify Players cards. */
export function VerifyPlayerRatingsRow({
  batting,
  bowling,
  fielding,
  highlight = [],
}: {
  batting: number | null;
  bowling: number | null;
  fielding: number | null;
  highlight?: readonly RatingKey[];
}): React.ReactElement {
  // w-full (not flex-1): flexBasis 0 in a column parent collapses after list updates.
  return (
    <View className="w-full flex-row items-center gap-3">
      <Stat label="Bat" value={batting} highlighted={highlight.includes('bat')} />
      <Stat label="Bowl" value={bowling} highlighted={highlight.includes('bowl')} />
      <Stat label="Field" value={fielding} highlighted={highlight.includes('field')} />
    </View>
  );
}

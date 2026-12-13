import { TOURNAMENT_STATE_LABELS, type TournamentState } from '@acc/types';
import { View } from 'react-native';
import { Text } from './ui/Text';

const STATE_STYLES: Record<TournamentState, string> = {
  NEW: 'bg-[#E2EBF2]',
  REGISTRATION_OPEN: 'bg-[#FFEEDF]',
  REGISTRATION_CLOSED: 'bg-[#E2EBF2]',
  TEAMS_FINALIZED: 'bg-[#DFF6F6]',
  FIXTURE_PUBLISHED: 'bg-[#E2EBF2]',
  LIVE: 'bg-[#FF7A0F]',
  KNOCKOUT: 'bg-[#FF7A0F]',
  COMPLETED: 'bg-[#01B4BA]',
};

const STATE_TEXT: Record<TournamentState, string> = {
  NEW: 'text-[#01406D]',
  REGISTRATION_OPEN: 'text-[#C85A00]',
  REGISTRATION_CLOSED: 'text-[#01406D]',
  TEAMS_FINALIZED: 'text-[#00858A]',
  FIXTURE_PUBLISHED: 'text-[#01406D]',
  LIVE: 'text-white',
  KNOCKOUT: 'text-white',
  COMPLETED: 'text-white',
};

export function StateBadge({ state }: { state: TournamentState }): React.ReactElement {
  return (
    <View className={`h-8 self-start items-center justify-center rounded-full px-3 ${STATE_STYLES[state]}`}>
      <Text
        variant="caption"
        className={`font-sans-medium text-[12px] tracking-wider ${STATE_TEXT[state]}`}
      >
        {TOURNAMENT_STATE_LABELS[state]}
      </Text>
    </View>
  );
}

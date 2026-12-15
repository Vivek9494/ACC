import type {
  CaptainPendingManOfMatch,
  PendingScorecardConfirmationCardView,
  ScorerStartableMatch,
} from '@acc/types';
import type { Router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ActionCard } from './ActionCard';
import { ConfirmScorecardDashboardCard } from './ConfirmScorecardDashboardCard';
import { ScorerStartMatchCard } from './ScorerStartMatchCard';
import { Text } from '../ui/Text';
import {
  handleScorerDashboardPress,
  scorerDashboardButtonLabel,
} from '../../lib/scorer-dashboard';
import { momCardGradient } from '../../theme/colors';

export interface PendingDutyDashboardSlice {
  scorerMatch: ScorerStartableMatch | null;
  pendingScorecardConfirmations: PendingScorecardConfirmationCardView[];
  pendingManOfMatch: CaptainPendingManOfMatch | null;
}

/** Scorer start, own-team scorecard confirm, and MoM — shared across role homes. */
export function buildPendingDutySections(
  duties: PendingDutyDashboardSlice,
  router: Router,
  onOpenMatchSetup?: (match: ScorerStartableMatch) => void,
): ReactNode[] {
  const mom = duties.pendingManOfMatch;

  return [
    duties.scorerMatch ? (
      <ScorerStartMatchCard
        key="scorer-match"
        match={duties.scorerMatch}
        buttonLabel={scorerDashboardButtonLabel(duties.scorerMatch)}
        onStartPress={() =>
          handleScorerDashboardPress(duties.scorerMatch!, router, onOpenMatchSetup)
        }
      />
    ) : null,
    ...(duties.pendingScorecardConfirmations ?? []).map((item) => (
      <ConfirmScorecardDashboardCard
        key={`confirm-scorecard-${item.matchId}`}
        item={item}
        onPress={() => router.push(`/matches/${item.matchId}/scorecard`)}
      />
    )),
    mom ? (
      <ActionCard
        key="pending-mom"
        title="Man of the Match — Required"
        actionLabel="Select Man of the Match"
        urgency={mom.overdue ? 'urgent' : 'normal'}
        onAction={() => router.push(`/matches/${mom.matchId}/man-of-the-match`)}
        gradientColors={momCardGradient}
        titleClassName="font-sans-bold text-lg text-white"
      >
        {mom.resultLine || mom.dueAt ? (
          <View className="gap-1">
            {mom.resultLine ? (
              <Text className="font-sans-semibold text-sm text-white/90">{mom.resultLine}</Text>
            ) : null}
            {mom.dueAt ? (
              <Text
                className={`font-sans text-sm ${mom.overdue ? 'font-sans-semibold text-white' : 'text-white/90'}`}
              >
                {mom.overdue
                  ? `Overdue — required by end of match day (${mom.dueAt.slice(0, 10)})`
                  : `Required by end of match day (${mom.dueAt.slice(0, 10)})`}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ActionCard>
    ) : null,
  ].filter((section) => section !== null);
}

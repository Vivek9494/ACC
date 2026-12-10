import type {
  CaptainPendingManOfMatch,
  PendingScorecardConfirmationCardView,
  ScorerStartableMatch,
} from '@acc/types';
import type { Router } from 'expo-router';
import type { ReactNode } from 'react';

import { ActionCard } from './ActionCard';
import { ConfirmScorecardDashboardCard } from './ConfirmScorecardDashboardCard';
import { ScorerStartMatchCard } from './ScorerStartMatchCard';
import { Text } from '../ui/Text';
import {
  handleScorerDashboardPress,
  scorerDashboardButtonLabel,
} from '../../lib/scorer-dashboard';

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
        onAction={() => router.push(`/matches/${mom.matchId}/scorecard`)}
      >
        {mom.resultLine ? (
          <Text className="font-sans text-sm text-on-surface-variant">{mom.resultLine}</Text>
        ) : null}
        {mom.dueAt ? (
          <Text
            className={`font-sans text-sm ${mom.overdue ? 'text-error' : 'text-on-surface-variant'}`}
          >
            {mom.overdue
              ? `Overdue — required by end of match day (${mom.dueAt.slice(0, 10)})`
              : `Required by end of match day (${mom.dueAt.slice(0, 10)})`}
          </Text>
        ) : null}
        <Text className="font-sans text-sm text-on-surface-variant">
          Select the player of the match for {mom.teamName}.
        </Text>
      </ActionCard>
    ) : null,
  ].filter((section) => section !== null);
}

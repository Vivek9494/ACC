import type { CaptainScorerAssignmentMatch, ScorerStartableMatch } from '@acc/types';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { buildCenterSevakDashboardSections } from '../../../src/components/dashboard/buildCenterSevakDashboardSections';
import { DashboardScaffold } from '../../../src/components/dashboard/DashboardScaffold';
import { MatchSetupDialog } from '../../../src/components/dashboard/MatchSetupDialog';
import { AssignScorerDialog } from '../../../src/components/scoring/AssignScorerDialog';
import { useCenterSevakDashboard } from '../../../src/hooks/useCenterSevakDashboard';
import { useActiveBroadcast } from '../../../src/hooks/useActiveBroadcast';
import { prependBroadcastSection } from '../../../src/lib/dashboard-broadcast';
import { useAuth } from '../../../src/lib/auth-context';
import { useTournamentDetailPress } from '../../../src/lib/use-safe-navigate';

export default function CenterSevakDashboardScreen(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const onTournamentPress = useTournamentDetailPress(user);
  const { dashboard, isLoading, error, retry } = useCenterSevakDashboard();
  const { broadcast } = useActiveBroadcast(!isLoading && !error);
  const [assignmentMatch, setAssignmentMatch] = useState<CaptainScorerAssignmentMatch | null>(null);
  const [setupMatch, setSetupMatch] = useState<ScorerStartableMatch | null>(null);

  const sections = useMemo(() => {
    const base =
      dashboard && user
        ? buildCenterSevakDashboardSections(
            dashboard,
            router,
            user,
            retry,
            retry,
            (match) => setAssignmentMatch(match),
            (match) => setSetupMatch(match),
            onTournamentPress,
          )
        : [];
    return prependBroadcastSection(base, broadcast);
  }, [broadcast, dashboard, onTournamentPress, router, retry, user]);

  return (
    <>
      <DashboardScaffold
        headerFallbackName="Sevak"
        isLoading={isLoading}
        error={error}
        onRetry={retry}
        sections={sections}
      />
      <AssignScorerDialog
        visible={assignmentMatch !== null}
        matchId={assignmentMatch?.matchId ?? null}
        assignedScorerUserId={assignmentMatch?.assignedScorer?.userId ?? null}
        onClose={() => setAssignmentMatch(null)}
        onAssigned={retry}
      />
      <MatchSetupDialog
        visible={setupMatch !== null}
        match={setupMatch}
        onClose={() => setSetupMatch(null)}
      />
    </>
  );
}

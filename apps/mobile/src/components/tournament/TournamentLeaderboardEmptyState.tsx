import { EmptyState } from '@acc/ui';
import { EMPTY_LEADERBOARD_ILLUSTRATION } from '../ui/empty-state-illustrations';

/** Leaderboard tab empty state — no player stats yet (§15.5). */
export function TournamentLeaderboardEmptyState(): React.ReactElement {
  return (
    <EmptyState
      image={EMPTY_LEADERBOARD_ILLUSTRATION}
      title="No leaderboard yet"
      description="Player rankings will appear here once matches are played."
    />
  );
}

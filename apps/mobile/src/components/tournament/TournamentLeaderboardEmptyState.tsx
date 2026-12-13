import { EMPTY_LEADERBOARD_ILLUSTRATION, EmptyState } from '../ui/EmptyState';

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

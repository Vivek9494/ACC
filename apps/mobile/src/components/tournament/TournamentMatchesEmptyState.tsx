import { EmptyState } from '@acc/ui';
import { EMPTY_MATCHES_ILLUSTRATION } from '../ui/empty-state-illustrations';

const DEFAULT_DESCRIPTION = "Matches will appear here once they're scheduled.";

export interface TournamentMatchesEmptyStateProps {
  /** When true with onSchedulePress, shows Schedule Matches below the copy. */
  canSchedule?: boolean;
  onSchedulePress?: () => void;
  /** Description under the title. */
  message?: string;
}

/** Empty Matches tab — shared illustration empty state with optional schedule CTA. */
export function TournamentMatchesEmptyState({
  canSchedule = false,
  onSchedulePress,
  message = DEFAULT_DESCRIPTION,
}: TournamentMatchesEmptyStateProps): React.ReactElement {
  return (
    <EmptyState
      image={EMPTY_MATCHES_ILLUSTRATION}
      title="No matches scheduled yet"
      description={message}
      actionLabel={canSchedule && onSchedulePress ? 'Schedule Matches' : undefined}
      onAction={canSchedule ? onSchedulePress : undefined}
      actionVariant="secondary"
    />
  );
}

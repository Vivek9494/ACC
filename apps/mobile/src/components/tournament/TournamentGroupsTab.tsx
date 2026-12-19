import type { GroupSummary, TeamSummary } from '@acc/types';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { useAuth } from '../../lib/auth-context';
import { tournamentSubpathHref } from '../../lib/tournament-detail-route';
import { Button, EmptyState } from '@acc/ui';
import { EMPTY_MATCHES_ILLUSTRATION } from '../ui/empty-state-illustrations';
import { EditableTournamentGroupSection } from './EditableTournamentGroupSection';

export interface TournamentGroupsTabProps {
  tournamentId: string;
  groups: GroupSummary[];
  allTeams: TeamSummary[];
  /** Server-resolved organizer flag (canEdit) — type-aware organize rights. */
  canManageGroups?: boolean;
  onGroupsChanged: () => void | Promise<void>;
}

/** Tournament Groups tab — editable group cards and add-more CTA. */
export function TournamentGroupsTab({
  tournamentId,
  groups,
  allTeams,
  canManageGroups = false,
  onGroupsChanged,
}: TournamentGroupsTabProps): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const handleEditStart = useCallback(
    (groupId: string) => {
      void (async () => {
        await onGroupsChanged();
        setEditingGroupId(groupId);
      })();
    },
    [onGroupsChanged],
  );

  const handleEditEnd = useCallback(() => {
    setEditingGroupId(null);
  }, []);

  function openCreateGroup(): void {
    router.push(tournamentSubpathHref(user, tournamentId, 'create-group'));
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        image={EMPTY_MATCHES_ILLUSTRATION}
        title="No groups yet"
        description="Groups will appear here once teams are divided into groups."
        action={
          canManageGroups ? (
            <Button
              label="Create Group"
              variant="secondary"
              onPress={openCreateGroup}
              className="w-full max-w-xs"
            />
          ) : null
        }
      />
    );
  }

  return (
    <View className="gap-4">
      {groups.map((group) => (
        <EditableTournamentGroupSection
          key={group.id}
          group={group}
          tournamentId={tournamentId}
          allTeams={allTeams}
          canEdit={canManageGroups}
          isEditing={editingGroupId === group.id}
          onEditStart={() => handleEditStart(group.id)}
          onEditEnd={handleEditEnd}
          onGroupsChanged={onGroupsChanged}
        />
      ))}
      {canManageGroups ? (
        <Button
          label="Add More Groups"
          onPress={openCreateGroup}
          className="mt-1 w-full"
        />
      ) : null}
    </View>
  );
}

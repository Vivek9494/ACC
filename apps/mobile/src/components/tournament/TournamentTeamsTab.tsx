import { TEAM_FORM_MESSAGES, type TeamSummary } from '@acc/types';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Alert, View } from 'react-native';

import { useAuth } from '../../lib/auth-context';
import { canManageTournamentTeam } from '../../lib/can-manage-tournament-team';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';
import { ApiRequestError, deleteTeam } from '../../lib/api';
import { tournamentSubpathHref } from '../../lib/tournament-detail-route';
import { EMPTY_MATCHES_ILLUSTRATION, EmptyState } from '../ui/EmptyState';
import { Text } from '../ui/Text';
import { AddNewTeamButton } from './AddNewTeamButton';
import { TeamListItem } from './TeamListItem';

export interface TournamentTeamsTabProps {
  tournamentId: string;
  teams: TeamSummary[];
  numberOfTeams: number;
  /** Viewer roster team in this tournament; null when not on a team. */
  myTeamId?: string | null;
  /** Server-resolved organizer flag (canEdit) for Add Team. */
  canCreateTeam?: boolean;
  onTeamsChanged?: () => void;
}

function TeamsSectionHeading({ label }: { label: string }): React.ReactElement {
  return (
    <Text className="font-sans-bold text-xs uppercase tracking-wider text-on-surface-variant">
      {label}
    </Text>
  );
}

function TeamRow({
  team,
  tournamentId,
  canManage,
  onOpenDetail,
  onTeamsChanged,
}: {
  team: TeamSummary;
  tournamentId: string;
  canManage: boolean;
  onOpenDetail: (teamId: string) => void;
  onTeamsChanged?: () => void;
}): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();

  const openEdit = useCallback(() => {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'teams/[teamId]/edit', { teamId: team.id }),
    );
  }, [router, team.id, tournamentId, user]);

  const requestDelete = useCallback(() => {
    if (team.hasMatches) {
      Alert.alert('Cannot delete team', TEAM_FORM_MESSAGES.delete.hasMatches);
      return;
    }
    confirmDestructiveDeleteAlert({
      title: TEAM_FORM_MESSAGES.delete.confirmTitle,
      message: TEAM_FORM_MESSAGES.delete.confirmMessage(team.name),
      onConfirm: async () => {
        try {
          await deleteTeam(tournamentId, team.id);
          onTeamsChanged?.();
        } catch (err) {
          Alert.alert(
            'Could not delete team',
            err instanceof ApiRequestError ? err.message : 'Could not delete the team.',
          );
        }
      },
    });
  }, [onTeamsChanged, team, tournamentId]);

  return (
    <TeamListItem
      team={team}
      onPress={() => onOpenDetail(team.id)}
      onEdit={canManage ? openEdit : undefined}
      onDelete={canManage && !team.hasMatches ? requestDelete : undefined}
    />
  );
}

/** Tournament Teams tab — empty state or populated team list. */
export function TournamentTeamsTab({
  tournamentId,
  teams,
  numberOfTeams,
  myTeamId = null,
  canCreateTeam = false,
  onTeamsChanged,
}: TournamentTeamsTabProps): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const canManage = canCreateTeam && canManageTournamentTeam(user);
  const atTeamCap = teams.length >= numberOfTeams;

  const { myTeam, otherTeams } = useMemo(() => {
    if (!myTeamId) {
      return { myTeam: null, otherTeams: teams };
    }
    const own = teams.find((team) => team.id === myTeamId) ?? null;
    return {
      myTeam: own,
      otherTeams: own ? teams.filter((team) => team.id !== myTeamId) : teams,
    };
  }, [myTeamId, teams]);

  function openAddTeam(): void {
    router.push(tournamentSubpathHref(user, tournamentId, 'add-team'));
  }

  function openTeamDetail(teamId: string): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'teams/[teamId]', { teamId }),
    );
  }

  const canAdd = canCreateTeam && !atTeamCap;

  if (teams.length === 0) {
    return (
      <EmptyState
        image={EMPTY_MATCHES_ILLUSTRATION}
        title="No teams yet"
        description="Teams will appear here once they're added or registered."
        action={canAdd ? <AddNewTeamButton onPress={openAddTeam} /> : null}
      />
    );
  }

  return (
    // -mx-4 px-5: parent tab body is px-4 (16); cards need 20px side margins.
    <View className="-mx-4 px-5" style={{ overflow: 'visible' }}>
      {canAdd ? (
        <View className="items-center" style={{ marginTop: 5, marginBottom: 5, paddingBottom: 12 }}>
          <AddNewTeamButton onPress={openAddTeam} />
        </View>
      ) : null}

      <View style={{ gap: 12, overflow: 'visible' }}>
        {myTeam ? (
          <View style={{ gap: 12, overflow: 'visible' }}>
            <TeamsSectionHeading label="My Team" />
            <TeamRow
              team={myTeam}
              tournamentId={tournamentId}
              canManage={canManage}
              onOpenDetail={openTeamDetail}
              onTeamsChanged={onTeamsChanged}
            />
          </View>
        ) : null}

        {myTeam ? (
          <View style={{ gap: 12, overflow: 'visible' }}>
            <TeamsSectionHeading label="Other Teams" />
            {otherTeams.length === 0 ? (
              <Text className="font-sans text-sm text-on-surface-variant">No other teams yet.</Text>
            ) : (
              otherTeams.map((team) => (
                <TeamRow
                  key={team.id}
                  team={team}
                  tournamentId={tournamentId}
                  canManage={canManage}
                  onOpenDetail={openTeamDetail}
                  onTeamsChanged={onTeamsChanged}
                />
              ))
            )}
          </View>
        ) : (
          teams.map((team) => (
            <TeamRow
              key={team.id}
              team={team}
              tournamentId={tournamentId}
              canManage={canManage}
              onOpenDetail={openTeamDetail}
              onTeamsChanged={onTeamsChanged}
            />
          ))
        )}
      </View>
    </View>
  );
}

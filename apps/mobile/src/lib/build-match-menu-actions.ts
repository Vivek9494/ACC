import {
  MatchCardDisplayState,
  MatchSchedulingFormat,
  MatchState,
  deriveMatchCardDisplayState,
  isDeletableMatchState,
  isScoredMatchState,
  type AuthUser,
  type MatchState as MatchStateType,
} from '@acc/types';
import type { Router } from 'expo-router';
import { Alert } from 'react-native';

import { showAppToast } from './app-toast';
import { ApiRequestError, deleteMatch } from './api';
import { confirmDestructiveDeleteAlert } from './confirm-destructive-delete';
import { tournamentSubpathHref } from './tournament-detail-route';
import type { OverflowMenuAction } from '../components/ui/OverflowMenu';

/** Fields needed for Edit / Delete on list cards or Match Details. */
export type MatchMenuSource = {
  id: string;
  state: MatchStateType;
  displayState?: MatchCardDisplayState;
  canEdit?: boolean;
  canDelete?: boolean;
  isDeleted?: boolean;
};

export function buildMatchMenuActions(
  match: MatchMenuSource,
  tournamentId: string,
  tournamentSchedulingFormat: MatchSchedulingFormat | null | undefined,
  router: Router,
  options?: {
    onDeleted?: () => void;
    /** Admin / Club Manager — full upcoming edit + deletable-state delete. */
    canManage?: boolean;
    /**
     * Captain / VC of a team in this match — Edit + Delete only while
     * {@link MatchState.Scheduled}.
     */
    canCaptainManageScheduled?: boolean;
    user?: AuthUser | null;
  },
): OverflowMenuAction[] {
  if (match.isDeleted) {
    return [];
  }

  const isOrganizer = options?.canManage === true;
  const isCaptainScheduled =
    options?.canCaptainManageScheduled === true && match.state === MatchState.Scheduled;

  if (!isOrganizer && !isCaptainScheduled) {
    return [];
  }

  const actions: OverflowMenuAction[] = [];
  const displayState =
    match.displayState ?? deriveMatchCardDisplayState(match.state);

  const showEdit = isOrganizer
    ? displayState === MatchCardDisplayState.Scheduled && match.canEdit !== false
    : match.canEdit !== false;

  if (showEdit) {
    actions.push({
      key: 'edit-match',
      label: 'Edit',
      icon: 'create-outline',
      secondary: true,
      onPress: () => {
        router.push(
          tournamentSubpathHref(options.user ?? null, tournamentId, 'match-setup', {
            format: tournamentSchedulingFormat ?? MatchSchedulingFormat.Manual,
            matchId: match.id,
          }),
        );
      },
    });
  }

  const showDelete = isOrganizer
    ? isDeletableMatchState(match.state) && match.canDelete !== false
    : match.canDelete !== false;

  if (showDelete) {
    actions.push({
      key: 'delete-match',
      label: 'Delete',
      icon: 'trash-outline',
      destructive: true,
      onPress: () => {
        confirmDestructiveDeleteAlert({
          title: 'Delete this match?',
          message: isScoredMatchState(match.state)
            ? "This match has a full scorecard. Deleting it removes its runs, wickets and result from player career stats, leaderboards and the points table — including other teams' net run rate. The record is kept and stays visible to Admins."
            : "This can't be undone.",
          onConfirm: async () => {
            try {
              await deleteMatch(match.id);
              showAppToast('Match deleted');
              options?.onDeleted?.();
            } catch (err: unknown) {
              Alert.alert(
                'Could not delete match',
                err instanceof ApiRequestError
                  ? err.message
                  : 'You do not have permission to delete this match.',
              );
            }
          },
        });
      },
    });
  }

  return actions;
}

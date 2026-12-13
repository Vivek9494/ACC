import {
  BallType,
  MatchSchedulingFormat,
  MATCH_LIST_GROUP_FILTER,
  UserRole,
  canViewAdminUsersDirectory,
  filterMatchList,
  isManualSchedulingOnly,
  isMatchSchedulingFormatLocked,
  shouldShowKnockoutBracketEntry,
  tournamentSupportsGroups,
  type GroupSummary,
  type MatchListItem,
  type MatchSchedulingFormat as MatchSchedulingFormatType,
  type RegistrationStatus,
  type TournamentDetail,
  type TournamentType,
} from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ApiRequestError, listMatches, selectMatchSchedulingFormat } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { subscribeMatchDataInvalidation } from '../../lib/match-data-invalidation';
import { shouldShowKnockoutChartEntry } from './KnockoutBracketManageScreen';
import { tournamentSubpathHref } from '../../lib/tournament-detail-route';
import { GroupSetupRequiredDialog } from '../ui/GroupSetupRequiredDialog';
import { ScheduleMatchesNoTeamsDialog } from '../ui/ScheduleMatchesNoTeamsDialog';
import {
  SelectFormatSheet,
  type SelectFormatSheetHandle,
} from '../ui/SelectFormatSheet';
import { Button } from '../ui/Button';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { PillTabBar } from '../ui/PillTabBar';
import { Select } from '../ui/Select';
import { Text } from '../ui/Text';
import { MatchList } from './MatchList';
import { TournamentMatchesEmptyState } from './TournamentMatchesEmptyState';

export interface TournamentMatchesTabProps {
  tournamentId: string;
  active: boolean;
  teamCount: number;
  ballType: TournamentDetail['ballType'];
  teams?: TournamentDetail['teams'];
  groups?: GroupSummary[];
  tournamentType?: TournamentType;
  /** Server-resolved CREATE_MATCH gate for this tournament (includes Leather captains). */
  canScheduleMatches?: boolean;
  /** Server-resolved organizer edit flag — groups / create-team CTAs. */
  canEdit?: boolean;
  matchSchedulingFormat?: TournamentDetail['matchSchedulingFormat'];
  hasKnockoutBracket?: boolean;
  /** Server-resolved: groups exist, knockout size set, every group-stage match finished. */
  canGenerateKnockout?: boolean;
  tournamentName?: string;
  /** Viewer's registration in this tournament (`GET .../registrations/me`). */
  viewerRegistrationStatus?: RegistrationStatus | null;
}

export function TournamentMatchesTab({
  tournamentId,
  active,
  teamCount,
  ballType,
  teams = [],
  groups = [],
  tournamentType,
  canScheduleMatches = false,
  canEdit = false,
  matchSchedulingFormat = null,
  hasKnockoutBracket = false,
  canGenerateKnockout = false,
  tournamentName = '',
  viewerRegistrationStatus = null,
}: TournamentMatchesTabProps): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();

  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noTeamsDialogVisible, setNoTeamsDialogVisible] = useState(false);
  const [setupRequiredVisible, setSetupRequiredVisible] = useState(false);
  const [selectingFormat, setSelectingFormat] = useState(false);
  const [selectFormatError, setSelectFormatError] = useState<string | null>(null);
  const selectFormatSheetRef = useRef<SelectFormatSheetHandle>(null);

  const isLeatherBall = ballType === BallType.Leather;
  const showTeamFilter = isLeatherBall && teams.length > 0;
  const [teamFilter, setTeamFilter] = useState<string | null>(null);
  const showGroupFilter =
    tournamentType != null &&
    tournamentSupportsGroups({
      type: tournamentType,
      matchSchedulingFormat,
      groupCount: groups.length,
    });
  const [groupFilter, setGroupFilter] = useState<string>(MATCH_LIST_GROUP_FILTER.All);

  const teamCapsuleOptions = useMemo(
    () => [
      { value: 'all', label: 'All' },
      ...teams.map((team) => ({ value: team.id, label: team.name })),
    ],
    [teams],
  );

  const groupFilterOptions = useMemo(
    () => [
      { value: MATCH_LIST_GROUP_FILTER.All, label: 'All groups' },
      ...groups.map((group) => ({ value: group.id, label: group.name })),
      { value: MATCH_LIST_GROUP_FILTER.Knockout, label: 'Knockout' },
    ],
    [groups],
  );

  const filteredMatches = useMemo(
    () =>
      filterMatchList(matches, {
        teamId: teamFilter,
        groupFilter,
      }),
    [matches, teamFilter, groupFilter],
  );

  const hasMatches = matches.length > 0;
  const hasFilteredMatches = filteredMatches.length > 0;

  const emptyFilterMessage = useMemo((): string | null => {
    if (hasFilteredMatches || !hasMatches) {
      return null;
    }
    if (groupFilter !== MATCH_LIST_GROUP_FILTER.All) {
      if (groupFilter === MATCH_LIST_GROUP_FILTER.Knockout) {
        return 'No knockout matches yet.';
      }
      return 'No matches for this group.';
    }
    if (teamFilter) {
      return 'No matches for this team yet.';
    }
    return null;
  }, [groupFilter, hasFilteredMatches, hasMatches, teamFilter]);

  const canSchedule = canScheduleMatches;
  const canManageGroups = canEdit;
  const canCreateTeam = canEdit;
  /** Client hint only — create is gated by Permission.BACKFILL_MATCH on the server. */
  const canBackfillPastMatch =
    user?.role === UserRole.Admin && ballType === BallType.Leather;
  const showLiveMatchDetails = user != null && canViewAdminUsersDirectory(user.role);
  const manualSchedulingOnly = isManualSchedulingOnly(ballType);
  const showKnockoutChartEntry =
    !manualSchedulingOnly &&
    shouldShowKnockoutChartEntry({ matchSchedulingFormat, hasKnockoutBracket }, user);
  const showKnockoutBracketEntry =
    !manualSchedulingOnly &&
    shouldShowKnockoutBracketEntry({ canGenerateKnockout, hasKnockoutBracket }, user);
  const knockoutManageButtonLabel = hasKnockoutBracket
    ? 'Manage Knockout Bracket'
    : 'Generate Knockout Bracket';

  function handleKnockoutChartPress(): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'knockout-chart', {
        name: tournamentName,
      }),
    );
  }

  function handleKnockoutBracketPress(): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'knockout-bracket', {
        name: tournamentName,
      }),
    );
  }

  function handleBackfillPress(): void {
    router.push(tournamentSubpathHref(user, tournamentId, 'backfill-match'));
  }

  function renderKnockoutAndScheduleActions(options?: {
    /** When true, Schedule Matches is rendered in the empty state below the illustration. */
    omitSchedule?: boolean;
  }): React.ReactNode {
    const showSchedule = canSchedule && !options?.omitSchedule;
    if (
      !showKnockoutChartEntry &&
      !showKnockoutBracketEntry &&
      !showSchedule &&
      !canBackfillPastMatch
    ) {
      return null;
    }
    return (
      <View className="gap-3">
        {showKnockoutChartEntry ? (
          <Button
            label="Knockout Chart"
            variant="tertiary"
            onPress={handleKnockoutChartPress}
            className="w-full"
          />
        ) : null}

        {showKnockoutBracketEntry ? (
          <Button
            label={knockoutManageButtonLabel}
            variant="secondary"
            onPress={handleKnockoutBracketPress}
            className="w-full"
          />
        ) : null}

        {showSchedule ? (
          <Button
            label="Schedule Matches"
            variant="secondary"
            onPress={handleSchedulePress}
            className="mb-3 w-full"
          />
        ) : null}

        {canBackfillPastMatch ? (
          <Button
            label="Backfill past match"
            variant="tertiary"
            onPress={handleBackfillPress}
            className="w-full"
          />
        ) : null}
      </View>
    );
  }

  const loadMatches = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      setMatches(await listMatches(tournamentId));
    } catch (err) {
      setMatches([]);
      setError(err instanceof ApiRequestError ? err.message : 'Could not load matches.');
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!active) {
      return;
    }
    void loadMatches();
  }, [active, loadMatches]);

  useFocusEffect(
    useCallback(() => {
      if (!active) {
        return;
      }
      void loadMatches({ silent: loaded });
    }, [active, loadMatches, loaded]),
  );

  useEffect(() => {
    if (!active) {
      return;
    }
    return subscribeMatchDataInvalidation(() => {
      void loadMatches({ silent: true });
    });
  }, [active, loadMatches]);

  function handleSchedulePress(): void {
    if (!canSchedule) {
      return;
    }
    if (teamCount < 2) {
      setNoTeamsDialogVisible(true);
      return;
    }
    if (manualSchedulingOnly) {
      navigateToSchedulingFlow(MatchSchedulingFormat.Manual);
      return;
    }
    if (isMatchSchedulingFormatLocked(matchSchedulingFormat, groups.length)) {
      navigateToSchedulingFlow(MatchSchedulingFormat.GroupStageKnockout);
      return;
    }
    setSelectFormatError(null);
    selectFormatSheetRef.current?.present();
  }

  function handleCreateTeam(): void {
    setNoTeamsDialogVisible(false);
    router.push(tournamentSubpathHref(user, tournamentId, 'add-team'));
  }

  function handleCreateGroup(): void {
    setSetupRequiredVisible(false);
    router.push(
      tournamentSubpathHref(user, tournamentId, 'create-group', {
        schedulingFormat: MatchSchedulingFormat.GroupStageKnockout,
      }),
    );
  }

  function navigateToSchedulingFlow(format: MatchSchedulingFormatType): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'match-setup', {
        format,
      }),
    );
  }

  async function handleFormatSelect(format: MatchSchedulingFormatType): Promise<void> {
    // Sheet is already dismissed before this runs (avoids close/nav stutter).
    if (format === MatchSchedulingFormat.GroupStageKnockout && groups.length === 0) {
      setSetupRequiredVisible(true);
      return;
    }
    setSelectingFormat(true);
    setSelectFormatError(null);
    try {
      await selectMatchSchedulingFormat(tournamentId, format);
      navigateToSchedulingFlow(format);
    } catch (err) {
      setSelectFormatError(
        err instanceof ApiRequestError ? err.message : 'Could not save scheduling format.',
      );
      // Re-open so the user can see the error / retry.
      selectFormatSheetRef.current?.present();
    } finally {
      setSelectingFormat(false);
    }
  }

  function handleTeamFilterChange(value: string): void {
    setTeamFilter(value === 'all' ? null : value);
  }

  function handleGroupFilterChange(value: string): void {
    setGroupFilter(value);
  }

  if (loading && !loaded) {
    return (
      <View className="items-center py-16">
        <ActivityIndicator color={FIELD_ORANGE} />
      </View>
    );
  }

  if (error) {
    return (
      <View className="items-center px-6 py-12">
        <Text className="text-center font-sans text-base text-on-surface-variant">{error}</Text>
      </View>
    );
  }

  return (
    <>
      {hasMatches ? (
        <View className="gap-4">
          {renderKnockoutAndScheduleActions()}

          {showTeamFilter ? (
            <PillTabBar
              accessibilityLabel="Filter matches by team"
              layout="scroll"
              value={teamFilter ?? 'all'}
              options={teamCapsuleOptions}
              onChange={handleTeamFilterChange}
            />
          ) : null}

          {showGroupFilter ? (
            <Select
              label="Group"
              labelVariant="brand"
              placeholder="All groups"
              value={groupFilter}
              options={groupFilterOptions}
              onChange={handleGroupFilterChange}
            />
          ) : null}

          {hasFilteredMatches ? (
            <MatchList
              matches={filteredMatches}
              ballType={ballType}
              onMatchPress={(matchId) => router.push(`/matches/${matchId}`)}
              onWatchLivePress={(matchId) => router.push(`/matches/${matchId}/live`)}
              onScorecardPress={(matchId) => router.push(`/matches/${matchId}/scorecard`)}
              showLiveMatchDetails={showLiveMatchDetails}
            />
          ) : emptyFilterMessage ? (
            <Text className="py-8 text-center font-sans text-sm text-on-surface-variant">
              {emptyFilterMessage}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="gap-4">
          {renderKnockoutAndScheduleActions({ omitSchedule: true })}
          <TournamentMatchesEmptyState
            canSchedule={canSchedule}
            onSchedulePress={handleSchedulePress}
          />
        </View>
      )}

      <ScheduleMatchesNoTeamsDialog
        visible={noTeamsDialogVisible}
        teamCount={teamCount}
        canCreateTeam={canCreateTeam}
        onCancel={() => setNoTeamsDialogVisible(false)}
        onCreateTeam={canCreateTeam ? handleCreateTeam : undefined}
      />

      <SelectFormatSheet
        ref={selectFormatSheetRef}
        selecting={selectingFormat}
        errorMessage={selectFormatError}
        onCancel={() => {
          if (!selectingFormat) {
            setSelectFormatError(null);
          }
        }}
        onSelect={(format) => void handleFormatSelect(format)}
      />

      <GroupSetupRequiredDialog
        visible={setupRequiredVisible}
        canCreateGroup={canManageGroups}
        onCancel={() => setSetupRequiredVisible(false)}
        onCreateGroup={canManageGroups ? handleCreateGroup : undefined}
      />
    </>
  );
}

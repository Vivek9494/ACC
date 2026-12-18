import {
  BallType,
  MatchSchedulingFormat,
  MATCH_LIST_GROUP_FILTER,
  MATCH_SCHEDULING_FORMAT_LABELS,
  TournamentDisplayStatus,
  UserRole,
  canViewAdminUsersDirectory,
  DEFAULT_MATCH_LIST_SORT,
  MatchListSortMode,
  filterMatchList,
  getScheduleEntry,
  isManualSchedulingOnly,
  isTournamentEnded,
  matchInvolvesTeam,
  matchListSortToastLabel,
  shouldShowKnockoutBracketEntry,
  sortMatchesForTournamentTab,
  tournamentSupportsGroups,
  type GroupSummary,
  type MatchListItem,
  type MatchListSortPreference,
  type MatchSchedulingFormat as MatchSchedulingFormatType,
  type RegistrationStatus,
  type TournamentDetail,
  type TournamentType,
} from '@acc/types';
import { getDeviceTimezone } from '../../lib/device-timezone';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { ApiRequestError, listMatches, selectMatchSchedulingFormat } from '@acc/api-client';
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
import {
  EMPTY_PLAYERS_SMALL_ILLUSTRATION,
  EmptyState,
} from '../ui/EmptyState';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Select } from '../ui/Select';
import { Text } from '../ui/Text';
import { MatchList } from './MatchList';
import {
  MatchSortSheet,
  type MatchSortSheetHandle,
} from './MatchSortSheet';
import { MatchTeamFilterSortBar } from './MatchTeamFilterSortBar';
import {
  MatchTeamFilterSheet,
  type MatchTeamFilterOption,
  type MatchTeamFilterSheetHandle,
} from './MatchTeamFilterSheet';
import { TournamentMatchesEmptyState } from './TournamentMatchesEmptyState';

export interface TournamentMatchesTabProps {
  tournamentId: string;
  active: boolean;
  teamCount: number;
  ballType: TournamentDetail['ballType'];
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
  /** ISO UTC midnight for the last tournament calendar day — hides Schedule Matches after end-of-day. */
  endAt?: string;
  timezone?: string | null;
  /** Soft-deleted / cancelled tournaments still open on detail — empty copy differs. */
  displayStatus?: TournamentDetail['displayStatus'];
  /** Tournament teams for the Matches filter dropdown. */
  teams?: readonly { id: string; name: string; logoUrl: string | null }[];
  /** Lifted so filter/sort survive tab switches within this tournament. */
  selectedTeamId: string | null;
  onSelectedTeamIdChange: (teamId: string | null) => void;
  sort: MatchListSortPreference;
  onSortChange: (sort: MatchListSortPreference) => void;
  /** Scroll the parent tournament detail ScrollView to the top (after sort change). */
  onScrollListToTop?: () => void;
  /** Viewer's registration in this tournament (`GET .../registrations/me`). */
  viewerRegistrationStatus?: RegistrationStatus | null;
}

export function TournamentMatchesTab({
  tournamentId,
  active,
  teamCount,
  ballType,
  groups = [],
  tournamentType,
  canScheduleMatches = false,
  canEdit = false,
  matchSchedulingFormat = null,
  hasKnockoutBracket = false,
  canGenerateKnockout = false,
  tournamentName = '',
  endAt,
  timezone = null,
  displayStatus,
  teams = [],
  selectedTeamId,
  onSelectedTeamIdChange,
  sort,
  onSortChange,
  onScrollListToTop,
  viewerRegistrationStatus = null,
}: TournamentMatchesTabProps): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();

  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noTeamsDialogVisible, setNoTeamsDialogVisible] = useState(false);
  const [setupRequiredVisible, setSetupRequiredVisible] = useState(false);
  const [selectingFormat, setSelectingFormat] = useState(false);
  const [selectFormatError, setSelectFormatError] = useState<string | null>(null);
  const [sortToast, setSortToast] = useState<string | null>(null);
  const selectFormatSheetRef = useRef<SelectFormatSheetHandle>(null);
  const teamFilterSheetRef = useRef<MatchTeamFilterSheetHandle>(null);
  const sortSheetRef = useRef<MatchSortSheetHandle>(null);

  const endedOptions = useMemo(
    () => ({ fallbackTimezone: getDeviceTimezone() }),
    [],
  );
  const tournamentEnded = useMemo(
    () =>
      endAt != null && endAt !== ''
        ? isTournamentEnded({ endAt, timezone }, endedOptions)
        : false,
    [endAt, endedOptions, timezone],
  );
  const tournamentCancelled = displayStatus === TournamentDisplayStatus.Cancelled;

  const showGroupFilter =
    tournamentType != null &&
    tournamentSupportsGroups({
      type: tournamentType,
      matchSchedulingFormat,
      groupCount: groups.length,
    });
  const [groupFilter, setGroupFilter] = useState<string>(MATCH_LIST_GROUP_FILTER.All);

  const groupFilterOptions = useMemo(
    () => [
      { value: MATCH_LIST_GROUP_FILTER.All, label: 'All groups' },
      ...groups.map((group) => ({ value: group.id, label: group.name })),
      { value: MATCH_LIST_GROUP_FILTER.Knockout, label: 'Knockout' },
    ],
    [groups],
  );

  const teamFilterOptions = useMemo((): MatchTeamFilterOption[] => {
    return [...teams]
      .map((team) => ({
        id: team.id,
        name: team.name,
        logoUrl: team.logoUrl,
        matchCount: matches.filter((match) => matchInvolvesTeam(match, team.id)).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [matches, teams]);

  const filteredMatches = useMemo(() => {
    const filtered = filterMatchList(matches, {
      teamId: selectedTeamId,
      groupFilter,
    });
    return sortMatchesForTournamentTab(filtered, sort, selectedTeamId);
  }, [groupFilter, matches, selectedTeamId, sort]);

  const hasMatches = matches.length > 0;
  const hasFilteredMatches = filteredMatches.length > 0;
  const selectedTeamName =
    selectedTeamId == null
      ? null
      : (teams.find((team) => team.id === selectedTeamId)?.name ?? null);
  const showTeamFilterEmpty =
    hasMatches && !hasFilteredMatches && selectedTeamId != null && selectedTeamName != null;

  const emptyFilterMessage = useMemo((): string | null => {
    if (hasFilteredMatches || !hasMatches || showTeamFilterEmpty) {
      return null;
    }
    if (groupFilter !== MATCH_LIST_GROUP_FILTER.All) {
      if (groupFilter === MATCH_LIST_GROUP_FILTER.Knockout) {
        return 'No knockout matches yet.';
      }
      return 'No matches for this group.';
    }
    return null;
  }, [groupFilter, hasFilteredMatches, hasMatches, showTeamFilterEmpty]);

  function handleSortChange(next: MatchListSortPreference): void {
    onSortChange(next);
    setSortToast(matchListSortToastLabel(next));
    onScrollListToTop?.();
  }

  function handleTeamFilterChange(teamId: string | null): void {
    onSelectedTeamIdChange(teamId);
    if (teamId == null && sort.mode === MatchListSortMode.ByWinLoss) {
      onSortChange({ ...DEFAULT_MATCH_LIST_SORT });
      setSortToast('Sorted by match status');
      onScrollListToTop?.();
    }
  }

  useEffect(() => {
    if (!sortToast) {
      return;
    }
    const timer = setTimeout(() => setSortToast(null), 1600);
    return () => clearTimeout(timer);
  }, [sortToast]);

  const canSchedule = canScheduleMatches && !tournamentEnded;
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

  const loadMatches = useCallback(async (_options?: { silent?: boolean }) => {
    // `silent` kept for call-site clarity; we never swap empty/list for a spinner after
    // the first load (avoids remounting the empty illustration).
    setError(null);
    try {
      setMatches(await listMatches(tournamentId));
    } catch (err) {
      setMatches([]);
      // Older APIs 404'd cancelled tournament match lists while detail stayed open.
      const cancelledListNotFound =
        tournamentCancelled &&
        err instanceof ApiRequestError &&
        err.status === 404;
      setError(
        cancelledListNotFound
          ? null
          : err instanceof ApiRequestError
            ? err.message
            : 'Could not load matches.',
      );
    } finally {
      setLoaded(true);
    }
  }, [tournamentCancelled, tournamentId]);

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
    const entry = getScheduleEntry({
      ballType,
      matchSchedulingFormat,
      activeMatchCount: matches.length,
      groupCount: groups.length,
    });
    if (entry.kind === 'open_setup') {
      navigateToSchedulingFlow(entry.format);
      return;
    }
    setSelectFormatError(null);
    selectFormatSheetRef.current?.present();
  }

  const lockedFormatLabel = useMemo(() => {
    if (manualSchedulingOnly) {
      return null;
    }
    const entry = getScheduleEntry({
      ballType,
      matchSchedulingFormat,
      activeMatchCount: matches.length,
      groupCount: groups.length,
    });
    if (entry.kind !== 'open_setup') {
      return null;
    }
    return MATCH_SCHEDULING_FORMAT_LABELS[entry.format];
  }, [ballType, groups.length, manualSchedulingOnly, matchSchedulingFormat, matches.length]);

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

  function handleGroupFilterChange(value: string): void {
    setGroupFilter(value);
  }

  // Wait for the first fetch before empty/list UI. Otherwise the empty illustration
  // mounts briefly, then unmounts for the spinner, then remounts (visible flicker).
  if (!loaded) {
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
        <View style={{ gap: 16 }}>
          <View className="-mx-4 px-5">
            <MatchTeamFilterSortBar
              teams={teamFilterOptions}
              selectedTeamId={selectedTeamId}
              sort={sort}
              onOpenTeamPicker={() => teamFilterSheetRef.current?.present()}
              onOpenSort={() => sortSheetRef.current?.present()}
              sortToast={sortToast}
            />
          </View>

          {lockedFormatLabel ? (
            <Text style={{ fontSize: 13, lineHeight: 18, color: '#4F7393' }}>
              Format: {lockedFormatLabel}
            </Text>
          ) : null}

          {renderKnockoutAndScheduleActions()}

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
          ) : showTeamFilterEmpty && selectedTeamName ? (
            <EmptyState
              size="compact"
              image={EMPTY_PLAYERS_SMALL_ILLUSTRATION}
              title={`No matches for ${selectedTeamName}`}
              description="Try another team."
              action={
                <Pressable
                  onPress={() => handleTeamFilterChange(null)}
                  accessibilityRole="link"
                  hitSlop={8}
                >
                  <Text className="font-sans-semibold text-body text-primary">Show all teams</Text>
                </Pressable>
              }
            />
          ) : emptyFilterMessage ? (
            <Text className="py-8 text-center font-sans text-sm text-on-surface-variant">
              {emptyFilterMessage}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="gap-4">
          {lockedFormatLabel ? (
            <Text style={{ fontSize: 13, lineHeight: 18, color: '#4F7393' }}>
              Format: {lockedFormatLabel}
            </Text>
          ) : null}
          {renderKnockoutAndScheduleActions({ omitSchedule: true })}
          <TournamentMatchesEmptyState
            canSchedule={canSchedule}
            onSchedulePress={handleSchedulePress}
            message={
              tournamentCancelled
                ? 'This tournament was cancelled.'
                : tournamentEnded
                  ? 'This tournament has ended.'
                  : undefined
            }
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

      <MatchTeamFilterSheet
        ref={teamFilterSheetRef}
        teams={teamFilterOptions}
        selectedTeamId={selectedTeamId}
        onSelect={handleTeamFilterChange}
      />

      <MatchSortSheet
        ref={sortSheetRef}
        value={sort}
        teamSelected={selectedTeamId != null}
        onChange={handleSortChange}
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

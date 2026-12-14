import { PlayerCategory, type TeamDetailPlayerRow, type TeamDetailView } from '@acc/types';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ApiRequestError,
  assignTeamRoles,
  getTeamDetail,
  removePlayerFromTeam,
} from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';
import { tournamentSubpathHref } from '../../lib/tournament-detail-route';
import {
  momCardGlow,
  momCardGlowBoxShadow,
  momCardGradient,
} from '../../theme/colors';
import { radius } from '../../theme/radius';
import { Button } from '../ui/Button';
import { CircularAddButton } from '../ui/CircularAddButton';
import { EMPTY_PLAYERS_ILLUSTRATION, EmptyState } from '../ui/EmptyState';
import { type OverflowMenuAction } from '../ui/OverflowMenu';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { TeamPlayerCard } from './TeamPlayerCard';

type PlayerCategoryTab = 'fulltime' | 'parttime';

function SquadStatusCard({ detail }: { detail: TeamDetailView }): React.ReactElement {
  const playerLabel = `${detail.activePlayerCount} Active Player${detail.activePlayerCount === 1 ? '' : 's'}`;

  return (
    <View
      style={[
        squadStatusStyles.glowOuter,
        { backgroundColor: momCardGradient[1] },
        Platform.OS === 'web' ? { boxShadow: momCardGlowBoxShadow } : momCardGlow,
      ]}
    >
      <View className="overflow-hidden rounded-control p-5">
        <LinearGradient
          colors={[...momCardGradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
        <Text className="font-sans-semibold text-sm text-white/90">Squad Status</Text>
        <Text variant="section" className="mt-1 font-sans-bold text-white">
          {playerLabel}
        </Text>
        {detail.showPlayerCategorySplit ? (
          <View className="mt-4 flex-row flex-wrap gap-2">
            <View className="rounded-full bg-white/15 px-3 py-1">
              <Text className="font-sans-semibold text-xs text-white">
                Full-time Players: {detail.fulltimePlayerCount}
              </Text>
            </View>
            <View className="rounded-full bg-white/15 px-3 py-1">
              <Text className="font-sans-semibold text-xs text-white">
                Part-time Players: {detail.parttimePlayerCount}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const squadStatusStyles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // Enough for momCardGlow; keep tight before the next section.
    marginBottom: 4,
  },
});

function renderPlayerCards({
  players,
  showViewProfile,
  busyUserId,
  onViewProfile,
  menuActionsFor,
}: {
  players: TeamDetailPlayerRow[];
  showViewProfile: boolean;
  busyUserId: string | null;
  onViewProfile: (player: TeamDetailPlayerRow) => void;
  menuActionsFor: (player: TeamDetailPlayerRow) => OverflowMenuAction[];
}): React.ReactElement[] {
  return players.map((player) => (
    <TeamPlayerCard
      key={player.userId}
      player={player}
      showViewProfile={showViewProfile}
      onViewProfile={() => onViewProfile(player)}
      menuActions={menuActionsFor(player)}
      menuBusy={busyUserId === player.userId}
    />
  ));
}

export interface TeamDetailScreenProps {
  tournamentId: string;
  teamId: string;
}

/** Tournament team roster with squad status and player cards. */
export function TeamDetailScreen({
  tournamentId,
  teamId,
}: TeamDetailScreenProps): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<TeamDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [categoryTab, setCategoryTab] = useState<PlayerCategoryTab>('fulltime');

  const load = useCallback(async (opts?: { quiet?: boolean }) => {
    const quiet = opts?.quiet === true;
    if (!quiet) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getTeamDetail(tournamentId, teamId);
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load team details.');
    } finally {
      if (!quiet) {
        setLoading(false);
      }
    }
  }, [teamId, tournamentId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const fulltimePlayers = useMemo(
    () =>
      detail?.showPlayerCategorySplit
        ? detail.players.filter((player) => player.playerCategory === PlayerCategory.Fulltime)
        : [],
    [detail],
  );
  const parttimePlayers = useMemo(
    () =>
      detail?.showPlayerCategorySplit
        ? detail.players.filter((player) => player.playerCategory === PlayerCategory.Parttime)
        : [],
    [detail],
  );
  const uncategorizedPlayers = useMemo(
    () =>
      detail?.showPlayerCategorySplit
        ? detail.players.filter(
            (player) =>
              player.playerCategory !== PlayerCategory.Fulltime &&
              player.playerCategory !== PlayerCategory.Parttime,
          )
        : [],
    [detail],
  );

  const categoryTabOptions = useMemo(
    () =>
      detail
        ? ([
            {
              value: 'fulltime' as const,
              label: `Full-time (${detail.fulltimePlayerCount})`,
            },
            {
              value: 'parttime' as const,
              label: `Part-time (${detail.parttimePlayerCount})`,
            },
          ] as const)
        : [],
    [detail],
  );

  const selectedCategoryPlayers =
    categoryTab === 'fulltime' ? fulltimePlayers : parttimePlayers;

  function openPlayerProfile(userId: string, firstName: string, lastName: string): void {
    router.push(
      tournamentSubpathHref(user, tournamentId, 'players/[userId]', {
        userId,
        firstName,
        lastName,
      }),
    );
  }

  function openAddPlayers(): void {
    if (!detail) {
      return;
    }
    router.push(
      tournamentSubpathHref(user, tournamentId, 'teams/[teamId]/add-players', {
        teamId,
        teamName: detail.name,
      }),
    );
  }

  function confirmRemovePlayer(player: TeamDetailPlayerRow): void {
    confirmDestructiveDeleteAlert({
      title: 'Remove player from team?',
      message: `${player.firstName} ${player.lastName} will be removed from this team. Their tournament registration and completed-match history will remain.`,
      onConfirm: async () => {
        setBusyUserId(player.userId);
        try {
          await removePlayerFromTeam(tournamentId, teamId, player.userId);
          setDetail((current) => {
            if (!current) {
              return current;
            }
            const removed = current.players.find((row) => row.userId === player.userId);
            if (!removed) {
              return current;
            }
            return {
              ...current,
              activePlayerCount: Math.max(0, current.activePlayerCount - 1),
              fulltimePlayerCount:
                removed.playerCategory === 'FULLTIME'
                  ? Math.max(0, current.fulltimePlayerCount - 1)
                  : current.fulltimePlayerCount,
              parttimePlayerCount:
                removed.playerCategory === 'PARTTIME'
                  ? Math.max(0, current.parttimePlayerCount - 1)
                  : current.parttimePlayerCount,
              rosterSlotsRemaining:
                current.rosterSlotsRemaining == null ? null : current.rosterSlotsRemaining + 1,
              players: current.players.filter((row) => row.userId !== player.userId),
            };
          });
        } catch (err) {
          Alert.alert(
            'Could not remove player',
            err instanceof ApiRequestError ? err.message : 'Please try again.',
          );
        } finally {
          setBusyUserId(null);
        }
      },
    });
  }

  async function assignCaptainRole(player: TeamDetailPlayerRow): Promise<void> {
    setBusyUserId(player.userId);
    try {
      await assignTeamRoles(tournamentId, teamId, { captainUserId: player.userId });
      await load({ quiet: true });
    } catch (err) {
      Alert.alert(
        'Could not assign Captain',
        err instanceof ApiRequestError ? err.message : 'Please try again.',
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function assignViceCaptainRole(player: TeamDetailPlayerRow): Promise<void> {
    setBusyUserId(player.userId);
    try {
      await assignTeamRoles(tournamentId, teamId, { viceCaptainUserId: player.userId });
      await load({ quiet: true });
    } catch (err) {
      Alert.alert(
        'Could not assign Vice-Captain',
        err instanceof ApiRequestError ? err.message : 'Please try again.',
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function assignWicketKeeperRole(player: TeamDetailPlayerRow): Promise<void> {
    setBusyUserId(player.userId);
    try {
      await assignTeamRoles(tournamentId, teamId, {
        wicketKeeperUserId: player.userId,
        isWicketKeeper: !player.isWicketKeeper,
      });
      await load({ quiet: true });
    } catch (err) {
      Alert.alert(
        'Could not update Wicket-keeper',
        err instanceof ApiRequestError ? err.message : 'Please try again.',
      );
    } finally {
      setBusyUserId(null);
    }
  }

  function menuActionsFor(player: TeamDetailPlayerRow): OverflowMenuAction[] {
    if (!detail) {
      return [];
    }
    const actions: OverflowMenuAction[] = [];
    if (detail.canAssignTeamRoles) {
      actions.push(
        {
          key: 'captain',
          label: 'Captain Role',
          secondary: true,
          onPress: () => void assignCaptainRole(player),
        },
        {
          key: 'vice-captain',
          label: 'Vice-captain Role',
          secondary: true,
          onPress: () => void assignViceCaptainRole(player),
        },
        {
          key: 'wicket-keeper',
          label: 'Wicket-keeper Role',
          secondary: true,
          onPress: () => void assignWicketKeeperRole(player),
        },
      );
    }
    if (detail.canRemovePlayers) {
      actions.push({
        key: 'delete',
        label: 'Delete',
        destructive: true,
        onPress: () => confirmRemovePlayer(player),
      });
    }
    return actions;
  }

  const playerCardHandlers = detail
    ? {
        showViewProfile: detail.canViewPlayerProfiles,
        busyUserId,
        onViewProfile: (player: TeamDetailPlayerRow) =>
          openPlayerProfile(player.userId, player.firstName, player.lastName),
        menuActionsFor,
      }
    : null;

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={detail?.name ?? 'Team'} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {!loading && error ? (
        <View className="px-4">
          <Text className="font-sans text-sm text-primary">{error}</Text>
        </View>
      ) : null}

      {detail && playerCardHandlers ? (
        <ScrollView
          className="flex-1 px-4"
          contentContainerClassName="gap-4 pb-6"
          style={{ paddingBottom: Math.max(insets.bottom, 24) }}
        >
          <SquadStatusCard detail={detail} />

          <View className="gap-3">
            <View className="flex-row items-center justify-between gap-3">
              <Text variant="section" className="font-sans-bold text-on-surface">
                Team Players
              </Text>
              {detail.canAddPlayers &&
              (detail.rosterSlotsRemaining == null || detail.rosterSlotsRemaining > 0) ? (
                <CircularAddButton
                  shape="square"
                  accessibilityLabel="Add players to team"
                  onPress={openAddPlayers}
                />
              ) : null}
            </View>
            {detail.players.length === 0 ? (
              <EmptyState
                image={EMPTY_PLAYERS_ILLUSTRATION}
                title="No players yet"
                description="Add players to build your squad."
              />
            ) : detail.showPlayerCategorySplit ? (
              <View className="gap-3">
                <View
                  accessibilityRole="tablist"
                  accessibilityLabel="Player category"
                  className="w-full flex-row gap-3"
                >
                  {categoryTabOptions.map((option) => {
                    const selected = categoryTab === option.value;
                    return (
                      <View key={option.value} className="min-w-0 flex-1">
                        <Button
                          variant={selected ? 'primary' : 'outline'}
                          label={option.label}
                          fullWidth
                          accessibilityRole="tab"
                          accessibilityState={{ selected }}
                          onPress={() => setCategoryTab(option.value)}
                        />
                      </View>
                    );
                  })}
                </View>
                {selectedCategoryPlayers.length === 0 ? (
                  <Text className="font-sans text-sm text-on-surface-variant">
                    {categoryTab === 'fulltime'
                      ? 'No full-time players on this team.'
                      : 'No part-time players on this team.'}
                  </Text>
                ) : (
                  renderPlayerCards({
                    players: selectedCategoryPlayers,
                    ...playerCardHandlers,
                  })
                )}
                {uncategorizedPlayers.length > 0
                  ? renderPlayerCards({
                      players: uncategorizedPlayers,
                      ...playerCardHandlers,
                    })
                  : null}
              </View>
            ) : (
              renderPlayerCards({
                players: detail.players,
                ...playerCardHandlers,
              })
            )}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

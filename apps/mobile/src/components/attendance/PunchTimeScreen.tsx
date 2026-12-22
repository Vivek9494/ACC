import {
  AttendancePunchSource,
  composePunchTimeOnMatchDayUtc,
  seedPunchPickerDate,
  serverVenueTimezone,
  type PunchTimeAttendanceView,
  type PunchTimePlayerRow,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { usePreventRemove } from '@react-navigation/native';
import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ApiRequestError,
  getPunchTimeAttendance,
  revokeAttendancePunch,
  setAttendancePunch,
  unverifyLateAttendancePunch,
  verifyLateAttendancePunch,
} from '@acc/api-client';
import { EditPunchTimeDialog } from '../attendance/EditPunchTimeDialog';
import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { Button, CARD_ELEVATION_STYLE, Text, FIELD_ORANGE } from '@acc/ui';
import { EditEmojiButton } from '../ui/EditEmojiButton';
import { PillTabBar } from '../ui/PillTabBar';
import { showAppToast } from '../../lib/app-toast';
import { colors } from '@/theme/colors';

/** Player row chrome — matches Confirmed Playing 11 (p-2 + sm avatar). */
const PUNCH_TIME_PLAYER_CARD_CLASS =
  'flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface p-2';

interface EditTarget {
  player: PunchTimePlayerRow;
  title: string;
  initialValue: Date;
  canRevoke: boolean;
}

function matchScheduleAnchor(view: PunchTimeAttendanceView): {
  matchDate: string | null;
  startTime: string | null;
} {
  return {
    matchDate: view.matchDate,
    startTime: view.startTime ?? view.reportingTime,
  };
}

const LATE_CHANGE_ERROR_MESSAGES: Record<string, string> = {
  NOT_VERIFIABLE: 'No longer marked late.',
  NOT_UNVERIFIABLE: 'Late arrival is no longer verified.',
  NOT_FOUND: 'Arrival record was cleared.',
  FORBIDDEN: 'You no longer have permission to change this.',
  PUNCH_TIME_READ_ONLY: 'Punch time is closed for this match.',
  INVALID_MATCH_STATE: 'Punch time is closed for this match.',
  PENALTY_ALREADY_ASSIGNED: "Penalty already assigned to be served, can't remove",
  PENALTY_NOT_REVERSIBLE: "Penalty came from an earlier match, can't remove here",
};

function lateChangeFailureReason(reason: unknown): string {
  if (reason instanceof ApiRequestError) {
    return LATE_CHANGE_ERROR_MESSAGES[reason.error.code] ?? reason.message;
  }
  return 'Network error — check your connection.';
}

function playerFullName(player: PunchTimePlayerRow): string {
  return `${player.firstName} ${player.lastName}`.trim();
}

function SectionHeader({ label }: { label: string }): React.ReactElement {
  return (
    <Text className="font-sans-bold text-xs uppercase tracking-wider text-on-surface-variant">
      {label}
    </Text>
  );
}

function playerRoleSuffix(player: PunchTimePlayerRow): string {
  return player.isDesignatedServer ? ' · Penalty server' : '';
}

function playerSourceSuffix(player: PunchTimePlayerRow): string {
  if (player.source === AttendancePunchSource.Auto) {
    return ' · Auto';
  }
  if (player.source === AttendancePunchSource.Manual) {
    return ' · Manual';
  }
  return '';
}

function PlayerCard({
  player,
  trailing,
  subtitle,
  subtitleClassName,
}: {
  player: PunchTimePlayerRow;
  trailing: React.ReactNode;
  subtitle: string;
  subtitleClassName?: string;
}): React.ReactElement {
  return (
    <View className={PUNCH_TIME_PLAYER_CARD_CLASS} style={CARD_ELEVATION_STYLE}>
      <PlayerAvatar
        firstName={player.firstName}
        profilePhotoUrl={player.profilePhotoUrl}
        size="sm"
        shape="square"
      />
      <View className="min-w-0 flex-1">
        <Text className="font-sans-bold text-base text-on-surface">
          {player.firstName} {player.lastName}
        </Text>
        <Text className={`font-sans text-sm ${subtitleClassName ?? 'text-on-surface-variant'}`}>
          {subtitle}
        </Text>
      </View>
      {trailing}
    </View>
  );
}

/**
 * Local toggle — saved only via the bottom button.
 * Verified: solid check → pending removal (minus outline).
 * Unverified: empty circle → pending add (check outline).
 */
function LateVerifyToggle({
  player,
  pending,
  disabled,
  onPress,
}: {
  player: PunchTimePlayerRow;
  pending: boolean;
  disabled: boolean;
  onPress: () => void;
}): React.ReactElement {
  const name = playerFullName(player);
  const checked = player.verifiedLate !== pending;
  const iconName = player.verifiedLate
    ? pending
      ? 'remove-circle-outline'
      : 'check-circle'
    : pending
      ? 'check-circle-outline'
      : 'radio-button-unchecked';
  const label = player.verifiedLate
    ? pending
      ? `${name}: late arrival will be removed. Tap to keep it`
      : `Select ${name} to remove late arrival`
    : pending
      ? `${name}: late arrival will be confirmed. Tap to cancel`
      : `Select ${name} to confirm late arrival`;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
      className="h-10 w-10 items-center justify-center active:opacity-70"
    >
      <MaterialIcons
        name={iconName}
        size={24}
        color={player.verifiedLate && !pending ? colors.primary : FIELD_ORANGE}
      />
    </Pressable>
  );
}

function PlayerCardSection({
  label,
  players,
  renderPlayer,
}: {
  label: string;
  players: PunchTimePlayerRow[];
  renderPlayer: (player: PunchTimePlayerRow) => React.ReactElement;
}): React.ReactElement | null {
  if (players.length === 0) {
    return null;
  }

  return (
    <View className="mb-4 gap-2">
      <SectionHeader label={label} />
      <View className="gap-2">{players.map((player) => renderPlayer(player))}</View>
    </View>
  );
}

export interface PunchTimeTeamTab {
  id: string;
  name: string;
}

export interface PunchTimeScreenProps {
  matchId: string;
  teamId: string;
  /** Admin/CM on ACC-vs-ACC — one tab per ACC team. */
  teamTabs?: readonly PunchTimeTeamTab[];
  /** Post-match historical view — hide enter/edit/verify actions. */
  readOnly?: boolean;
}

/** Captain Punch Time attendance view (Phase 1 + designated penalty servers). */
export function PunchTimeScreen({
  matchId,
  teamId,
  teamTabs,
  readOnly = false,
}: PunchTimeScreenProps): React.ReactElement {
  const insets = useSafeAreaInsets();
  const [selectedTeamId, setSelectedTeamId] = useState(teamId);
  const [view, setView] = useState<PunchTimeAttendanceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  /**
   * Late players whose verification should flip on save (userId). Unverified → verify,
   * verified → un-verify; direction comes from the row's current `verifiedLate`.
   */
  const [pendingLateIds, setPendingLateIds] = useState<ReadonlySet<string>>(new Set());
  const [confirmingLate, setConfirmingLate] = useState(false);
  const navigation = useNavigation();

  const pendingVerify =
    view?.late.filter((p) => pendingLateIds.has(p.userId) && !p.verifiedLate) ?? [];
  const pendingUnverify =
    view?.late.filter((p) => pendingLateIds.has(p.userId) && p.verifiedLate) ?? [];
  const pendingTotal = pendingVerify.length + pendingUnverify.length;

  useEffect(() => {
    setSelectedTeamId(teamId);
  }, [teamId]);

  useEffect(() => {
    setPendingLateIds(new Set());
  }, [selectedTeamId]);

  usePreventRemove(pendingTotal > 0 && !confirmingLate, ({ data }) => {
    Alert.alert('Discard unsaved late arrival changes?', undefined, [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  function changeTeam(nextTeamId: string): void {
    if (nextTeamId === selectedTeamId || pendingTotal === 0) {
      setSelectedTeamId(nextTeamId);
      return;
    }
    Alert.alert('Discard unsaved late arrival changes?', undefined, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setSelectedTeamId(nextTeamId) },
    ]);
  }

  function togglePendingLate(userId: string): void {
    setPendingLateIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setView(await getPunchTimeAttendance(matchId, selectedTeamId));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load punch time.');
    } finally {
      setLoading(false);
    }
  }, [matchId, selectedTeamId]);

  useEffect(() => {
    void load();
  }, [load]);

  function openEdit(player: PunchTimePlayerRow, title: string, canRevoke: boolean): void {
    if (!view) {
      return;
    }
    const timeZone = serverVenueTimezone(view.timezone);
    const initial = seedPunchPickerDate({
      match: matchScheduleAnchor(view),
      timeZone,
      reportingTime: view.reportingTime,
      existingPunchUtc: player.punchTimeUtc,
    });
    setEditTarget({ player, title, initialValue: initial, canRevoke });
  }

  async function handleSave(punchTimeUtc: string): Promise<void> {
    if (!editTarget || !view) {
      return;
    }
    setWorking(true);
    try {
      const timeZone = serverVenueTimezone(view.timezone);
      const normalizedUtc = composePunchTimeOnMatchDayUtc(
        matchScheduleAnchor(view),
        timeZone,
        new Date(punchTimeUtc),
      );
      setView(
        await setAttendancePunch(matchId, editTarget.player.userId, selectedTeamId, {
          punchTimeUtc: normalizedUtc,
        }),
      );
      setEditTarget(null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not save arrival time.');
    } finally {
      setWorking(false);
    }
  }

  async function handleRevoke(): Promise<void> {
    if (!editTarget) {
      return;
    }
    setWorking(true);
    try {
      setView(await revokeAttendancePunch(matchId, editTarget.player.userId, selectedTeamId));
      setEditTarget(null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not clear arrival.');
    } finally {
      setWorking(false);
    }
  }

  async function submitPendingLateChanges(): Promise<void> {
    const changes = [...pendingVerify, ...pendingUnverify];
    if (changes.length === 0) {
      setPendingLateIds(new Set());
      return;
    }

    setConfirmingLate(true);
    setWorking(true);
    const results = await Promise.allSettled(
      changes.map((player) =>
        player.verifiedLate
          ? unverifyLateAttendancePunch(matchId, player.userId, selectedTeamId)
          : verifyLateAttendancePunch(matchId, player.userId, selectedTeamId),
      ),
    );
    const failures = changes.flatMap((player, index) => {
      const result = results[index];
      return result?.status === 'rejected'
        ? [{ player, reason: lateChangeFailureReason(result.reason) }]
        : [];
    });

    let refreshed: PunchTimeAttendanceView | null = null;
    try {
      refreshed = await getPunchTimeAttendance(matchId, selectedTeamId);
      setView(refreshed);
    } catch {
      // Keep the last good view; failures below still report per player.
    }

    // A failed change stays pending only if the row still has the state it was flipping from.
    const wasVerified = new Map(failures.map((f) => [f.player.userId, f.player.verifiedLate]));
    const rows = refreshed?.late ?? view?.late ?? [];
    setPendingLateIds(
      new Set(
        rows.filter((p) => wasVerified.get(p.userId) === p.verifiedLate).map((p) => p.userId),
      ),
    );
    setConfirmingLate(false);
    setWorking(false);

    const savedCount = changes.length - failures.length;
    if (savedCount > 0) {
      setError(null);
      showAppToast(
        savedCount === 1 ? 'Late arrival change saved' : `${savedCount} late arrival changes saved`,
      );
    }
    if (failures.length > 0) {
      Alert.alert(
        failures.length === 1
          ? 'Could not save 1 change'
          : `Could not save ${failures.length} changes`,
        failures.map((f) => `${playerFullName(f.player)}: ${f.reason}`).join('\n'),
      );
    }
  }

  function confirmPendingLateChanges(): void {
    const players = (n: number): string => `${n} player${n === 1 ? '' : 's'}`;
    const addPart =
      pendingVerify.length > 0 ? `mark ${players(pendingVerify.length)} late (adds a penalty)` : '';
    const removePart =
      pendingUnverify.length > 0
        ? `remove late for ${players(pendingUnverify.length)} (reverses their penalty)`
        : '';
    const body = [addPart, removePart].filter(Boolean).join(' and ');
    Alert.alert(`${body.charAt(0).toUpperCase()}${body.slice(1)}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => void submitPendingLateChanges() },
    ]);
  }

  const pendingActionLabel =
    pendingUnverify.length === 0
      ? `Confirm Late Arrival (${pendingTotal})`
      : pendingVerify.length === 0
        ? `Remove Late Arrival (${pendingTotal})`
        : `Save Changes (${pendingTotal})`;

  const pencilButton = (
    player: PunchTimePlayerRow,
    title: string,
    canRevoke: boolean,
  ): React.ReactElement | null => {
    if (readOnly) {
      return null;
    }
    const playerName = `${player.firstName} ${player.lastName}`.trim();
    return (
      <EditEmojiButton
        onPress={() => openEdit(player, title, canRevoke)}
        accessibilityLabel={`Edit arrival time for ${playerName}`}
      />
    );
  };

  return (
    <View className="flex-1 bg-background">
      {teamTabs && teamTabs.length > 1 ? (
        <View className="px-4 pb-2">
          <PillTabBar
            options={teamTabs.map((team) => ({ value: team.id, label: team.name }))}
            value={selectedTeamId}
            onChange={changeTeam}
            accessibilityLabel="ASC team punch time"
          />
        </View>
      ) : null}

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {!loading && view ? (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) }}
        >
          <View className="mb-6 gap-3 rounded-control border border-primary/30 bg-primary-container/30 p-4">
            <Text
              className="font-sans-bold text-card-title text-on-surface"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {view.matchTitle}
            </Text>
            <View className="flex-row items-end justify-between">
              <View>
                <Text className="font-sans-bold text-4xl text-on-surface">
                  {view.playersPresentCount}
                </Text>
                <Text className="font-sans text-sm text-on-surface-variant">Players Present</Text>
              </View>
              <View className="rounded-full bg-primary px-4 py-2">
                <Text className="font-sans-semibold text-sm text-on-primary">
                  {view.aggregateStatusLabel}
                </Text>
              </View>
            </View>
            <Text className="font-sans text-sm text-on-surface-variant">
              Reporting: {view.reportingTimeLabel}
            </Text>
          </View>

          {error ? <Text className="mb-3 font-sans text-sm text-primary">{error}</Text> : null}

          <PlayerCardSection
            label="On Time / Arrived"
            players={view.onTime}
            renderPlayer={(player) => (
              <PlayerCard
                key={player.userId}
                player={player}
                subtitle={`Arrived at ${player.arrivedAtLabel ?? '—'}${playerSourceSuffix(player)}${playerRoleSuffix(player)}`}
                trailing={pencilButton(player, 'Edit arrival time', true)}
              />
            )}
          />

          <PlayerCardSection
            label="Late Arrival"
            players={view.late}
            renderPlayer={(player) => (
              <PlayerCard
                key={player.userId}
                player={player}
                subtitle={`Arrived at ${player.arrivedAtLabel ?? '—'} · Late${playerSourceSuffix(player)}${playerRoleSuffix(player)}`}
                subtitleClassName="text-primary"
                trailing={
                  readOnly ? (
                    player.verifiedLate ? (
                      <MaterialIcons name="check-circle" size={24} color={colors.primary} />
                    ) : null
                  ) : (
                    <View className="flex-row items-center">
                      {pencilButton(player, 'Edit arrival time', true)}
                      <LateVerifyToggle
                        player={player}
                        pending={pendingLateIds.has(player.userId)}
                        disabled={working}
                        onPress={() => togglePendingLate(player.userId)}
                      />
                    </View>
                  )
                }
              />
            )}
          />

          <PlayerCardSection
            label="Not Arrived"
            players={view.notArrived}
            renderPlayer={(player) => (
              <PlayerCard
                key={player.userId}
                player={player}
                subtitle={`Not arrived${playerRoleSuffix(player)}`}
                subtitleClassName="text-on-surface-variant"
                trailing={pencilButton(player, 'Enter arrival time', false)}
              />
            )}
          />
        </ScrollView>
      ) : null}

      {!readOnly && !loading && view && pendingTotal > 0 ? (
        <View
          className="border-t border-outline-variant bg-surface px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <Button
            fullWidth
            label={pendingActionLabel}
            accessibilityLabel={`${pendingActionLabel}: ${pendingVerify.length} to mark late, ${pendingUnverify.length} to remove`}
            loading={confirmingLate}
            disabled={working}
            onPress={confirmPendingLateChanges}
          />
        </View>
      ) : null}

      {!loading && error && !view ? (
        <View className="px-4">
          <Text className="font-sans text-sm text-primary">{error}</Text>
        </View>
      ) : null}

      <EditPunchTimeDialog
        visible={editTarget != null}
        title={editTarget?.title ?? ''}
        initialValue={editTarget?.initialValue ?? new Date()}
        onClose={() => setEditTarget(null)}
        onSave={handleSave}
        onRevoke={editTarget?.canRevoke ? handleRevoke : undefined}
        working={working}
      />
    </View>
  );
}

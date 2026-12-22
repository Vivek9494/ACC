import { colors } from '@/theme/colors';
import {
  MAX_SUBSTITUTES,
  PLAYING_XI_CANT_CHANGE_NOW_TOAST,
  PLAYING_XI_SIZE,
  POLL_RESULTS_SECTION_LABELS,
  REGISTRATION_PLAYER_TYPE_LABELS,
  isEligibleSuspensionForManualDecision,
  isPlayingXiEditableStatus,
  type PollPlayingXiPlayerRow,
  type PollPlayingXiSelectionView,
  type PollSuspensionPlayerRow,
  type PollTallyPlayerRow,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cancelSuspension,
  carryForwardSuspension,
  confirmPollPlayingXi,
  getPollPlayingXiSelection,
  ApiRequestError,
} from '@acc/api-client';
import { showAppToast } from '../../lib/app-toast';
import { openConfirmSheet } from '../ui/ConfirmSheetProvider';
import { refreshHomeDashboards } from '../../lib/dashboard-refresh';
import { invalidateMatchData } from '../../lib/match-data-invalidation';
import {
  PLAYING_XI_FULL_TOAST,
  SUBSTITUTES_FULL_TOAST,
  isPlayingXiSelectionValid,
  playingXiOverLimitNotice,
  shakePlayingXiCounter,
} from '../../lib/playing-xi-limits';
import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { Button, Text, FIELD_ORANGE, CARD_ELEVATION_STYLE } from '@acc/ui';
import { ScreenHeader } from '../ui/ScreenHeader';
import { NavyPillTabBar } from '../ui/NavyPillTabBar';

/** Player row chrome — matches Confirmed Playing 11 (p-2 + sm avatar). */
const SQUAD_PLAYER_ROW_CLASS =
  'flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface p-2';

type XiTab = 'in' | 'out';
type SquadPick = 'PLAYING_XI' | 'SUBSTITUTE' | null;
type SquadBucket = 'PLAYING_XI' | 'SUBSTITUTE';

function leatherPlayerTypeLabel(player: Pick<PollTallyPlayerRow, 'playerType'>): string | null {
  return player.playerType ? REGISTRATION_PLAYER_TYPE_LABELS[player.playerType] : null;
}

function OutReferenceRow({ player }: { player: PollTallyPlayerRow }): React.ReactElement {
  const playerTypeLabel = leatherPlayerTypeLabel(player);

  return (
    <View className={SQUAD_PLAYER_ROW_CLASS} style={CARD_ELEVATION_STYLE}>
      <PlayerAvatar
        firstName={player.firstName}
        profilePhotoUrl={player.profilePhotoUrl}
        size="sm"
        shape="square"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-bold text-base text-on-surface">
          {player.firstName} {player.lastName}
        </Text>
        {playerTypeLabel ? (
          <Text className="font-sans text-sm text-on-surface-variant">{playerTypeLabel}</Text>
        ) : null}
      </View>
      <MaterialIcons name="cancel" size={24} color={colors.textMuted} />
    </View>
  );
}

function SquadCheckbox({
  checked,
  disabled,
}: {
  checked: boolean;
  disabled: boolean;
}): React.ReactElement {
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: checked ? '#FF7A0F' : '#FFFFFF',
        borderWidth: checked ? 0 : 1.5,
        borderColor: '#C9DAE8',
        opacity: disabled && !checked ? 0.5 : 1,
      }}
    >
      {checked ? <MaterialIcons name="check" size={16} color="#FFFFFF" /> : null}
    </View>
  );
}

function InSelectionRow({
  player,
  pick,
  bucket,
  listFull,
  onToggle,
}: {
  player: PollPlayingXiPlayerRow;
  pick: SquadPick;
  bucket: SquadBucket;
  listFull: boolean;
  onToggle: () => void;
}): React.ReactElement {
  const playerTypeLabel = leatherPlayerTypeLabel(player);
  const inOtherList =
    pick != null &&
    ((bucket === 'PLAYING_XI' && pick === 'SUBSTITUTE') ||
      (bucket === 'SUBSTITUTE' && pick === 'PLAYING_XI'));
  const checked = pick === bucket;
  const checkboxDisabled = inOtherList || (listFull && !checked);

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{
        checked,
        disabled: checkboxDisabled && !inOtherList ? listFull : inOtherList,
      }}
      className={`${SQUAD_PLAYER_ROW_CLASS} active:opacity-90`}
      style={[CARD_ELEVATION_STYLE, { minHeight: 44 }]}
    >
      <PlayerAvatar
        firstName={player.firstName}
        profilePhotoUrl={player.profilePhotoUrl}
        size="sm"
        shape="square"
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-bold text-base text-on-surface">
          {player.firstName} {player.lastName}
        </Text>
        {playerTypeLabel ? (
          <Text className="font-sans text-sm text-on-surface-variant">{playerTypeLabel}</Text>
        ) : null}
      </View>
      {inOtherList ? (
        <Text style={{ fontSize: 12, color: '#8FA6B8' }}>
          {pick === 'PLAYING_XI' ? 'In Playing 11' : 'Substitute'}
        </Text>
      ) : (
        <SquadCheckbox checked={checked} disabled={checkboxDisabled} />
      )}
    </Pressable>
  );
}

function CountChip({
  label,
  tone,
  selected,
  onPress,
  shakeX,
}: {
  label: string;
  tone: 'default' | 'complete' | 'over';
  selected: boolean;
  onPress: () => void;
  shakeX?: Animated.Value;
}): React.ReactElement {
  const toneClass =
    tone === 'complete'
      ? 'border-[#B3E6E8] bg-[#DFF6F6]'
      : tone === 'over'
        ? 'border-[#F5B8BA] bg-[#FDE4E4]'
        : selected
          ? 'border-primary bg-primary-container'
          : 'border-outline-variant bg-surface';
  const textClass =
    tone === 'complete'
      ? 'text-[#00858A]'
      : tone === 'over'
        ? 'text-[#C0393E]'
        : selected
          ? 'text-primary'
          : 'text-on-surface';

  const chip = (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      className={`rounded-control border px-3 py-2 ${toneClass}`}
    >
      <Text className={`text-center font-sans-semibold text-sm ${textClass}`}>{label}</Text>
    </Pressable>
  );

  return (
    <Animated.View style={{ flex: 1, transform: shakeX ? [{ translateX: shakeX }] : undefined }}>
      {chip}
    </Animated.View>
  );
}

/**
 * Late Arrival Penalty rows for THIS match: IN voters whose suspension was not
 * already carried forward / cancelled here (those are back in `in`).
 */
function servingPenaltyRows(view: PollPlayingXiSelectionView): PollSuspensionPlayerRow[] {
  const actionedHere = new Set(view.actionedSuspensions.map((row) => row.userId));
  return view.pendingSuspensions.filter(
    (row) => isEligibleSuspensionForManualDecision(row) && !actionedHere.has(row.userId),
  );
}

function SuspensionSelectionCard({
  player,
  checked,
  working,
  onToggle,
  onCarryForward,
  onCancel,
}: {
  player: PollSuspensionPlayerRow;
  checked: boolean;
  working: boolean;
  onToggle: (next: boolean) => void;
  onCarryForward: () => void;
  onCancel: () => void;
}): React.ReactElement {
  return (
    <View className={SQUAD_PLAYER_ROW_CLASS} style={CARD_ELEVATION_STYLE}>
      <Pressable
        onPress={() => !working && onToggle(!checked)}
        disabled={working}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: working }}
        accessibilityLabel={`${checked ? 'Remove' : 'Select'} ${player.firstName} ${player.lastName} to serve suspension`}
        className="h-10 w-10 items-center justify-center active:opacity-70"
      >
        <MaterialIcons
          name={checked ? 'check-box' : 'check-box-outline-blank'}
          size={24}
          color={checked ? colors.primary : colors.textMuted}
        />
      </Pressable>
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
        <Text className="font-sans text-sm text-on-surface-variant">
          {player.isCarriedForward
            ? 'Carried forward from previous match.'
            : 'Late arrival suspension'}
        </Text>
        {checked ? (
          <Text className="font-sans-medium text-xs text-primary">
            Selected to serve this match
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Carry forward suspension for ${player.firstName} ${player.lastName}`}
        disabled={working}
        onPress={onCarryForward}
        className="h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest active:opacity-70"
      >
        <MaterialIcons name="redo" size={18} color={FIELD_ORANGE} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Cancel suspension for ${player.firstName} ${player.lastName}`}
        disabled={working}
        onPress={onCancel}
        className="h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest active:opacity-70"
      >
        <MaterialIcons name="delete-outline" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

function PenaltyInfoModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}): React.ReactElement {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 items-center justify-center bg-scrim px-4" onPress={onClose}>
        <Pressable
          className="w-full max-w-sm gap-4 rounded-control bg-surface-container-lowest p-4"
          onPress={(event) => event.stopPropagation()}
        >
          <View className="flex-row items-center justify-between gap-3">
            <Text className="min-w-0 flex-1 font-sans-bold text-lg text-on-surface">
              Late Arrival Penalty Players
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close penalty information"
              className="w-11 items-center justify-center rounded-full bg-[#F1F2F5]"
            >
              <MaterialIcons name="close" size={20} color="#111111" />
            </Pressable>
          </View>
          <Text className="font-sans text-sm text-on-surface-variant">
            Serving suspension — sitting out this match. Carry forward or cancel to add them to the
            Playing 11 pool.
          </Text>
          <Text className="font-sans text-sm text-on-surface-variant">
            Designate players to serve their penalty at this match. They are separate from the
            Playing 11 and substitutes.
          </Text>
          <Button label="Close" variant="tertiary" onPress={onClose} className="" />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export interface PlayingXiSelectionScreenProps {
  pollId: string;
  /** When true, open with saved Playing 11 / subs pre-checked (Edit Squad). */
  editMode?: boolean;
  onConfirmed?: () => void;
}

/** Captain selects Playing 11 and substitutes from poll IN voters. */
export function PlayingXiSelectionScreen({
  pollId,
  editMode = false,
  onConfirmed,
}: PlayingXiSelectionScreenProps): React.ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selection, setSelection] = useState<PollPlayingXiSelectionView | null>(null);
  const [activeTab, setActiveTab] = useState<XiTab>('in');
  const [squadBucket, setSquadBucket] = useState<SquadBucket>('PLAYING_XI');
  const [picks, setPicks] = useState<Record<string, SquadPick>>({});
  const [designatedServerUserIds, setDesignatedServerUserIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [penaltyWorking, setPenaltyWorking] = useState(false);
  const [penaltyInfoVisible, setPenaltyInfoVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const xiShakeX = useRef(new Animated.Value(0)).current;
  const subShakeX = useRef(new Animated.Value(0)).current;
  const redirectedRef = useRef(false);

  /** `preserveSelection`: refetch after a penalty action without resetting the captain's picks. */
  const load = useCallback(async (options?: { preserveSelection?: boolean }) => {
    const preserve = options?.preserveSelection === true;
    if (!preserve) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getPollPlayingXiSelection(pollId);
      const statusBlocksEdit =
        data.matchState != null && !isPlayingXiEditableStatus(data.matchState);
      const editBlocked = statusBlocksEdit || data.canEditPlayingXi === false;
      if (data.hasSavedSquad && (!editMode || editBlocked)) {
        if (!redirectedRef.current) {
          redirectedRef.current = true;
          if (editMode && editBlocked) {
            showAppToast(PLAYING_XI_CANT_CHANGE_NOW_TOAST);
          }
          router.replace(`/participation-polls/${pollId}/confirmed-players` as Href);
        }
        // Keep the spinner up while navigation replaces this screen.
        return;
      }
      setSelection(data);
      if (preserve) {
        const inIds = new Set(data.in.map((player) => player.userId));
        const penaltyIds = new Set(
          servingPenaltyRows(data).map((player) => player.userId),
        );
        // Keep picks for players still in the pool; newly returned players start unchecked.
        setPicks((current) => {
          const merged: Record<string, SquadPick> = {};
          for (const userId of inIds) {
            merged[userId] = current[userId] ?? null;
          }
          return merged;
        });
        setDesignatedServerUserIds(
          (current) => new Set([...current].filter((userId) => penaltyIds.has(userId))),
        );
        return;
      }
      const initial: Record<string, SquadPick> = {};
      for (const player of data.playingXi) {
        initial[player.userId] = 'PLAYING_XI';
      }
      for (const player of data.substitutes) {
        initial[player.userId] = 'SUBSTITUTE';
      }
      for (const player of data.in) {
        if (initial[player.userId] == null) {
          initial[player.userId] = player.squadRole;
        }
      }
      setPicks(initial);
      // Manual choice: no suspension is selected merely because it is eligible.
      setDesignatedServerUserIds(new Set());
      setActiveTab('in');
      setLoading(false);
    } catch {
      setError('Could not load players.');
      setLoading(false);
    }
  }, [editMode, pollId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const playingXiIds = useMemo(
    () =>
      Object.entries(picks)
        .filter(([, role]) => role === 'PLAYING_XI')
        .map(([userId]) => userId),
    [picks],
  );
  const substituteIds = useMemo(
    () =>
      Object.entries(picks)
        .filter(([, role]) => role === 'SUBSTITUTE')
        .map(([userId]) => userId),
    [picks],
  );

  const eligibleSuspensions = useMemo(
    () => (selection ? servingPenaltyRows(selection) : []),
    [selection],
  );

  const penaltyPoolUserIds = useMemo(
    () => new Set(eligibleSuspensions.map((player) => player.userId)),
    [eligibleSuspensions],
  );

  const visibleInPlayers = useMemo(() => {
    if (!selection) {
      return [];
    }
    return selection.in.filter((player) => {
      // Mutually exclusive with Late Arrival Penalty (pending + carried-forward).
      if (penaltyPoolUserIds.has(player.userId)) {
        return false;
      }
      if (designatedServerUserIds.has(player.userId)) {
        return false;
      }
      return true;
    });
  }, [designatedServerUserIds, penaltyPoolUserIds, selection]);

  const showPenaltySection = eligibleSuspensions.length > 0;
  const xiOverLimit = playingXiIds.length > PLAYING_XI_SIZE;
  const subOverLimit = substituteIds.length > MAX_SUBSTITUTES;
  const xiComplete = playingXiIds.length === PLAYING_XI_SIZE;
  const selectionValid = isPlayingXiSelectionValid(playingXiIds.length, substituteIds.length);
  const overLimitNotice = playingXiOverLimitNotice(playingXiIds.length, substituteIds.length);
  const listFull =
    squadBucket === 'PLAYING_XI'
      ? playingXiIds.length >= PLAYING_XI_SIZE
      : substituteIds.length >= MAX_SUBSTITUTES;

  function confirmCarryForward(player: PollSuspensionPlayerRow): void {
    openConfirmSheet({
      title: 'Carry forward Suspension?',
      message: `Carry ${player.firstName} ${player.lastName}'s suspension forward to the next match? They will play this match.`,
      confirmLabel: 'Confirm',
      onConfirm: async () => {
        setPenaltyWorking(true);
        setError(null);
        try {
          await carryForwardSuspension(player.suspensionId);
          await load({ preserveSelection: true });
        } finally {
          setPenaltyWorking(false);
        }
      },
    });
  }

  function confirmCancelPenalty(player: PollSuspensionPlayerRow): void {
    openConfirmSheet({
      title: 'Cancel suspension?',
      message: `Cancel ${player.firstName} ${player.lastName}'s suspension? They will play this match and the penalty will be waived.`,
      confirmLabel: 'Confirm',
      confirmVariant: 'destructive',
      onConfirm: async () => {
        setPenaltyWorking(true);
        setError(null);
        try {
          await cancelSuspension(player.suspensionId);
          await load({ preserveSelection: true });
        } finally {
          setPenaltyWorking(false);
        }
      },
    });
  }

  function toggleBucketPick(userId: string): void {
    setError(null);
    const currentPick = picks[userId] ?? null;
    const inOtherList =
      currentPick != null &&
      ((squadBucket === 'PLAYING_XI' && currentPick === 'SUBSTITUTE') ||
        (squadBucket === 'SUBSTITUTE' && currentPick === 'PLAYING_XI'));
    if (inOtherList) {
      return;
    }

    const checkedInBucket = currentPick === squadBucket;
    if (checkedInBucket) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setPicks((current) => ({ ...current, [userId]: null }));
      return;
    }

    if (squadBucket === 'PLAYING_XI' && playingXiIds.length >= PLAYING_XI_SIZE) {
      shakePlayingXiCounter(xiShakeX);
      showAppToast(PLAYING_XI_FULL_TOAST);
      return;
    }
    if (squadBucket === 'SUBSTITUTE' && substituteIds.length >= MAX_SUBSTITUTES) {
      shakePlayingXiCounter(subShakeX);
      showAppToast(SUBSTITUTES_FULL_TOAST);
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setPicks((current) => ({ ...current, [userId]: squadBucket }));
  }

  function togglePenaltyServer(player: PollSuspensionPlayerRow, checked: boolean): void {
    setError(null);
    if (checked) {
      setPicks((current) => ({ ...current, [player.userId]: null }));
      setDesignatedServerUserIds((current) => new Set([...current, player.userId]));
      return;
    }
    setDesignatedServerUserIds((current) => {
      const next = new Set(current);
      next.delete(player.userId);
      return next;
    });
  }

  async function handleConfirm(): Promise<void> {
    if (!selectionValid || working) {
      return;
    }
    setWorking(true);
    setError(null);
    try {
      await confirmPollPlayingXi(pollId, {
        playingXi: playingXiIds,
        substitutes: substituteIds,
        penaltyServerUserIds: [...designatedServerUserIds],
      });
      invalidateMatchData();
      void refreshHomeDashboards();
      showAppToast('Playing 11 confirmed');
      onConfirmed?.();
      router.replace(`/participation-polls/${pollId}/confirmed-players` as Href);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : `Could not save the Playing 11. Select exactly ${PLAYING_XI_SIZE} Playing 11 players.`,
      );
    } finally {
      setWorking(false);
    }
  }

  const tabOptions = [
    { value: 'in' as const, label: 'IN', count: selection?.inCount ?? 0 },
    { value: 'out' as const, label: 'OUT', count: selection?.outCount ?? 0 },
  ] as const;

  const sectionLabel = POLL_RESULTS_SECTION_LABELS[activeTab === 'out' ? 'out' : 'in'];

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Confirm Playing 11 Players" />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {selection ? (
        <View className="flex-1">
          <View className="overflow-visible px-4 pt-1 pb-2">
            <NavyPillTabBar
              options={tabOptions}
              value={activeTab}
              onChange={setActiveTab}
              accessibilityLabel="Playing 11 poll status"
            />
          </View>

          <View className="flex-row items-center justify-between px-4 pb-2 pt-2">
            <Text className="font-sans-bold text-xs tracking-wider text-on-surface-variant">
              {sectionLabel}
            </Text>
          </View>

          <ScrollView className="flex-1 px-4" contentContainerClassName="gap-4 pb-4">
            {activeTab === 'in' ? (
              <>
                {overLimitNotice ? (
                  <View
                    className="rounded-control border px-3 py-3"
                    style={{ backgroundColor: '#FDE4E4', borderColor: '#F5B8BA' }}
                  >
                    <Text className="font-sans text-sm" style={{ color: '#C0393E' }}>
                      {overLimitNotice}
                    </Text>
                  </View>
                ) : null}

                <View className="flex-row gap-2">
                  <CountChip
                    label={`Playing 11 ${playingXiIds.length}/${PLAYING_XI_SIZE}`}
                    tone={xiOverLimit ? 'over' : xiComplete ? 'complete' : 'default'}
                    selected={squadBucket === 'PLAYING_XI'}
                    onPress={() => setSquadBucket('PLAYING_XI')}
                    shakeX={xiShakeX}
                  />
                  <CountChip
                    label={`Substitutes ${substituteIds.length}/${MAX_SUBSTITUTES}`}
                    tone={subOverLimit ? 'over' : 'default'}
                    selected={squadBucket === 'SUBSTITUTE'}
                    onPress={() => setSquadBucket('SUBSTITUTE')}
                    shakeX={subShakeX}
                  />
                </View>

                {visibleInPlayers.map((player) => (
                  <InSelectionRow
                    key={player.userId}
                    player={player}
                    pick={picks[player.userId] ?? null}
                    bucket={squadBucket}
                    listFull={listFull}
                    onToggle={() => toggleBucketPick(player.userId)}
                  />
                ))}
                {showPenaltySection ? (
                  <View className="mt-2 gap-3 border-t border-outline-variant pt-4">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-sans-bold text-xs uppercase tracking-wider text-on-surface-variant">
                        Late arrival penalty players
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="About late arrival penalty selection"
                        onPress={() => setPenaltyInfoVisible(true)}
                        className="h-8 w-8 items-center justify-center active:opacity-70"
                      >
                        <MaterialIcons name="info-outline" size={20} color={FIELD_ORANGE} />
                      </Pressable>
                    </View>
                    {eligibleSuspensions.map((player) => (
                      <SuspensionSelectionCard
                        key={player.suspensionId}
                        player={player}
                        checked={designatedServerUserIds.has(player.userId)}
                        working={working || penaltyWorking}
                        onToggle={(next) => togglePenaltyServer(player, next)}
                        onCarryForward={() => confirmCarryForward(player)}
                        onCancel={() => confirmCancelPenalty(player)}
                      />
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}

            {activeTab === 'out'
              ? selection.out.map((player) => (
                  <OutReferenceRow key={player.userId} player={player} />
                ))
              : null}
          </ScrollView>

          <View
            className="border-t border-outline-variant bg-background px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          >
            {error ? <Text className="mb-3 font-sans text-sm text-primary">{error}</Text> : null}
            <Button
              disabled={!selectionValid}
              loading={working}
              onPress={() => void handleConfirm()}
              fullWidth
              style={!selectionValid ? { backgroundColor: '#FFD2AE' } : undefined}
              accessibilityLabel="Confirm"
            >
              <Text
                style={{
                  fontFamily: 'Montserrat_600SemiBold',
                  fontSize: 15,
                  color: selectionValid ? '#FFFFFF' : 'rgba(255,255,255,0.85)',
                }}
              >
                Confirm
              </Text>
            </Button>
          </View>
        </View>
      ) : null}

      {!loading && error && !selection ? (
        <View className="px-4">
          <Text className="font-sans text-sm text-primary">{error}</Text>
        </View>
      ) : null}
      <PenaltyInfoModal visible={penaltyInfoVisible} onClose={() => setPenaltyInfoVisible(false)} />
    </View>
  );
}

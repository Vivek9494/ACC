import { colors } from '@/theme/colors';
import {
  POLL_RESULTS_SECTION_LABELS,
  PollVotePreviousResponse,
  formatPollVoteTimeLabel,
  type ParticipationPollTallyView,
  type PollResultsTab,
  type PollTallyPlayerRow,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  describeApiError,
  getParticipationPollTally,
  movePollPendingToIn,
} from '../../lib/api';
import { showAppToast } from '../../lib/app-toast';
import { formatPollCloseLine } from '../../lib/venue-time';
import { PlayerAvatar } from '../tournament/PlayerAvatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { ScreenHeader } from '../ui/ScreenHeader';
import { SegmentedTabs } from '../ui/SegmentedTabs';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';

type PollTabKey = PollResultsTab;
type MoveSourceTab = 'pending' | 'out';

/** Matches Confirmed List / Registered Players row chrome. */
const POLL_PLAYER_CARD_CLASS =
  'flex-row items-center gap-3 rounded-control border border-outline-variant';

const MOVE_BUTTON_STYLE = { height: 32, minHeight: 32, paddingHorizontal: 12 } as const;

function playersForTab(tally: ParticipationPollTallyView, tab: PollTabKey): PollTallyPlayerRow[] {
  if (tab === 'in') return tally.in;
  if (tab === 'out') return tally.out;
  return tally.pending;
}

function countForTab(tally: ParticipationPollTallyView, tab: PollTabKey): number {
  if (tab === 'in') return tally.inCount;
  if (tab === 'out') return tally.outCount;
  return tally.pendingCount;
}

function statusIcon(tab: PollTabKey): React.ReactElement {
  if (tab === 'in') {
    return <MaterialIcons name="check-circle" size={24} color={FIELD_ORANGE} />;
  }
  if (tab === 'out') {
    return <MaterialIcons name="cancel" size={24} color={colors.textMuted} />;
  }
  return <MaterialIcons name="schedule" size={24} color={colors.textMuted} />;
}

function playerDisplayName(player: Pick<PollTallyPlayerRow, 'firstName' | 'lastName'>): string {
  return `${player.firstName} ${player.lastName}`.trim();
}

function manualInTag(player: PollTallyPlayerRow): string | null {
  if (!player.addedByName) return null;
  if (player.previousResponse === PollVotePreviousResponse.Out) {
    return `Changed from OUT by ${player.addedByName}`;
  }
  return `Added by ${player.addedByName}`;
}

function isMoveSourceTab(tab: PollTabKey): tab is MoveSourceTab {
  return tab === 'pending' || tab === 'out';
}

function PollResultsTabBar({
  tally,
  activeTab,
  onChange,
}: {
  tally: ParticipationPollTallyView;
  activeTab: PollTabKey;
  onChange: (tab: PollTabKey) => void;
}): React.ReactElement {
  const showPending = tally.canViewPending && tally.pendingCount > 0;
  const tabs: { value: PollTabKey; label: string }[] = [
    { value: 'in', label: `In (${tally.inCount})` },
    { value: 'out', label: `Out (${tally.outCount})` },
  ];
  if (showPending) {
    tabs.push({ value: 'pending', label: `Pending (${tally.pendingCount})` });
  }

  return (
    <SegmentedTabs
      options={tabs}
      value={activeTab}
      onChange={onChange}
      accessibilityLabel="Poll results status"
    />
  );
}

function MoveConfirmModal({
  visible,
  title,
  working,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  working: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}): React.ReactElement {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable className="flex-1 justify-center bg-scrim px-6" onPress={onCancel}>
        <Pressable
          className="rounded-control bg-surface p-5"
          onPress={(event) => event.stopPropagation()}
        >
          <Text className="font-sans-bold text-lg text-on-surface">{title}</Text>
          <View className="mt-5 flex-row gap-3">
            <View className="flex-1">
              <Button
                variant="tertiary"
                label="Cancel"
                onPress={onCancel}
                disabled={working}
              />
            </View>
            <View className="flex-1">
              <Button
                variant="secondary"
                label={working ? 'Moving…' : 'Move'}
                onPress={onConfirm}
                disabled={working}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PollResultsPlayerCard({
  player,
  tab,
  timezone,
  showMoveButton,
  selectMode,
  selected,
  onToggleSelect,
  onMovePress,
  moveDisabled,
}: {
  player: PollTallyPlayerRow;
  tab: PollTabKey;
  timezone: string | null;
  showMoveButton: boolean;
  selectMode: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onMovePress: () => void;
  moveDisabled: boolean;
}): React.ReactElement {
  const voteTimeLabel =
    tab !== 'pending' && player.votedAt
      ? formatPollVoteTimeLabel(player.votedAt, timezone)
      : null;
  const manualTag = tab === 'in' ? manualInTag(player) : null;
  const showSelectChrome = selectMode && isMoveSourceTab(tab);

  const rowBody = (
    <>
      {showSelectChrome ? (
        <View
          className={`h-5 w-5 shrink-0 items-center justify-center rounded-control border ${
            selected ? 'border-primary bg-primary' : 'border-stone-300 bg-surface'
          }`}
        >
          {selected ? (
            <MaterialIcons name="check" size={14} color={colors.text} />
          ) : null}
        </View>
      ) : (
        <PlayerAvatar
          firstName={player.firstName}
          profilePhotoUrl={player.profilePhotoUrl}
          size="sm"
          shape="square"
        />
      )}
      <View className="min-w-0 flex-1">
        <Text className="font-sans-bold text-base text-on-surface">
          {player.firstName} {player.lastName}
        </Text>
        {manualTag ? (
          <Text style={{ fontSize: 13, color: '#8FA6B8' }}>{manualTag}</Text>
        ) : voteTimeLabel ? (
          <Text className="font-sans text-sm text-on-surface-variant">{voteTimeLabel}</Text>
        ) : null}
      </View>
      {showMoveButton && !selectMode ? (
        <Button
          variant="secondary"
          label="Move to IN"
          onPress={onMovePress}
          disabled={moveDisabled}
          style={MOVE_BUTTON_STYLE}
          textClassName="text-[13px]"
        />
      ) : showSelectChrome ? null : (
        statusIcon(tab)
      )}
    </>
  );

  if (showSelectChrome) {
    return (
      <Card
        onPress={onToggleSelect}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        className={POLL_PLAYER_CARD_CLASS}
      >
        {rowBody}
      </Card>
    );
  }

  return <Card className={POLL_PLAYER_CARD_CLASS}>{rowBody}</Card>;
}

export interface PollResultsScreenProps {
  pollId: string;
}

/** Tabbed IN / OUT / PENDING lists for a team participation poll (§9.7). */
export function PollResultsScreen({ pollId }: PollResultsScreenProps): React.ReactElement {
  const insets = useSafeAreaInsets();
  const [tally, setTally] = useState<ParticipationPollTallyView | null>(null);
  const [activeTab, setActiveTab] = useState<PollTabKey>('in');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<
    | { kind: 'single'; player: PollTallyPlayerRow; source: MoveSourceTab }
    | { kind: 'bulk'; count: number; source: MoveSourceTab }
    | null
  >(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTally(await getParticipationPollTally(pollId));
    } catch {
      setError('Could not load poll results.');
    } finally {
      setLoading(false);
    }
  }, [pollId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!tally) return;
    const showPending = tally.canViewPending && tally.pendingCount > 0;
    if (activeTab === 'pending' && !showPending) {
      setActiveTab('in');
      setSelectMode(false);
      setSelectedIds(new Set());
    }
  }, [activeTab, tally]);

  useEffect(() => {
    setSelectMode(false);
    setSelectedIds(new Set());
  }, [activeTab]);

  const activePlayers = useMemo(
    () => (tally ? playersForTab(tally, activeTab) : []),
    [activeTab, tally],
  );
  const activeCount = tally ? countForTab(tally, activeTab) : 0;
  const sectionLabel = POLL_RESULTS_SECTION_LABELS[activeTab];
  const playerPillLabel = `${activeCount} ${activeCount === 1 ? 'PLAYER' : 'PLAYERS'}`;

  const canShowMoveUi = Boolean(tally?.canMovePendingToIn);
  const showMoveActions = Boolean(canShowMoveUi && tally?.isClosed);
  const showCloseHint = Boolean(canShowMoveUi && tally && !tally.isClosed);
  const closeHintLine = tally
    ? formatPollCloseLine(tally.closesAt, tally.timezone, false)
    : '';
  const moveSourceActive = isMoveSourceTab(activeTab);
  const showTabMoveControls = showMoveActions && moveSourceActive;

  const selectedCount = selectedIds.size;

  const toggleSelect = useCallback((userId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  }, []);

  const applyMoveResult = useCallback(
    (result: Awaited<ReturnType<typeof movePollPendingToIn>>) => {
      setTally(result.tally);
      setSelectMode(false);
      setSelectedIds(new Set());

      if (result.moved.length === 1) {
        showAppToast(`${playerDisplayName(result.moved[0]!)} moved to IN`);
      } else if (result.moved.length > 1) {
        showAppToast(`${result.moved.length} players moved to IN`);
      }

      if (result.skipped.length > 0) {
        showAppToast(
          `${result.skipped.length} player${result.skipped.length === 1 ? ' was' : 's were'} already IN and were skipped`,
        );
      }
    },
    [],
  );

  const runMove = useCallback(
    async (playerIds: string[]) => {
      if (playerIds.length === 0) return;
      setMoving(true);
      try {
        const result = await movePollPendingToIn(pollId, { playerIds });
        applyMoveResult(result);
        setConfirmTarget(null);
      } catch (err) {
        showAppToast(describeApiError(err));
        setConfirmTarget(null);
      } finally {
        setMoving(false);
      }
    },
    [applyMoveResult, pollId],
  );

  const confirmTitle = (() => {
    if (!confirmTarget) return '';
    if (confirmTarget.source === 'out') {
      if (confirmTarget.kind === 'single') {
        return `${playerDisplayName(confirmTarget.player)} said they're OUT. Move them to IN?`;
      }
      return `${confirmTarget.count} players said they're OUT. Move them to IN?`;
    }
    if (confirmTarget.kind === 'single') {
      return `Move ${playerDisplayName(confirmTarget.player)} to IN?`;
    }
    return `Move ${confirmTarget.count} players to IN?`;
  })();

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <ScreenHeader title="Poll Results" />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {error ? (
        <View className="px-4">
          <Text className="font-sans text-sm text-primary">{error}</Text>
        </View>
      ) : null}

      {tally ? (
        <View className="flex-1">
          <View className="overflow-visible px-4 pt-1 pb-2">
            <PollResultsTabBar
              tally={tally}
              activeTab={activeTab}
              onChange={setActiveTab}
            />
          </View>

          <View className="flex-row items-center justify-between px-4 pb-2 pt-2">
            <Text className="font-sans-bold text-xs tracking-wider text-on-surface-variant">
              {sectionLabel}
            </Text>
            <View className="flex-row items-center gap-2">
              {showTabMoveControls ? (
                <Pressable
                  onPress={() => {
                    setSelectMode((prev) => {
                      if (prev) {
                        setSelectedIds(new Set());
                      }
                      return !prev;
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={selectMode ? 'Cancel select' : 'Select'}
                  className="rounded-full bg-primary-container px-3 py-1"
                >
                  <Text className="font-sans-bold text-xs text-primary">
                    {selectMode ? 'Cancel' : 'Select'}
                  </Text>
                </Pressable>
              ) : null}
              <View className="rounded-full bg-primary-container px-3 py-1">
                <Text className="font-sans-bold text-xs text-primary">{playerPillLabel}</Text>
              </View>
            </View>
          </View>

          <ScrollView
            className="flex-1 px-4"
            contentContainerClassName="gap-3 pb-8"
            contentContainerStyle={{
              paddingBottom: showTabMoveControls && selectMode && selectedCount > 0 ? 100 : 32,
            }}
          >
            {moveSourceActive && showCloseHint ? (
              <Text style={{ fontSize: 13, color: '#4F7393', marginBottom: 4 }}>
                {`You can move players to IN after voting closes on ${closeHintLine}.`}
              </Text>
            ) : null}

            {activePlayers.length === 0 ? (
              <Text className="py-6 font-sans text-sm text-on-surface-variant">No players</Text>
            ) : (
              activePlayers.map((player) => (
                <PollResultsPlayerCard
                  key={player.userId}
                  player={player}
                  tab={activeTab}
                  timezone={tally.timezone}
                  showMoveButton={showTabMoveControls}
                  selectMode={selectMode}
                  selected={selectedIds.has(player.userId)}
                  onToggleSelect={() => toggleSelect(player.userId)}
                  onMovePress={() => {
                    if (!isMoveSourceTab(activeTab)) return;
                    setConfirmTarget({ kind: 'single', player, source: activeTab });
                  }}
                  moveDisabled={moving}
                />
              ))
            )}
          </ScrollView>

          {showTabMoveControls && selectMode && selectedCount > 0 ? (
            <View
              className="border-t border-outline-variant bg-background px-4 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            >
              <Button
                variant="secondary"
                label={`Move ${selectedCount} to IN`}
                fullWidth
                disabled={moving}
                onPress={() => {
                  if (!isMoveSourceTab(activeTab)) return;
                  setConfirmTarget({
                    kind: 'bulk',
                    count: selectedCount,
                    source: activeTab,
                  });
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      <MoveConfirmModal
        visible={confirmTarget != null}
        title={confirmTitle}
        working={moving}
        onCancel={() => {
          if (!moving) setConfirmTarget(null);
        }}
        onConfirm={() => {
          if (confirmTarget?.kind === 'single') {
            void runMove([confirmTarget.player.userId]);
          } else if (confirmTarget?.kind === 'bulk') {
            void runMove([...selectedIds]);
          }
        }}
      />
    </SafeAreaView>
  );
}

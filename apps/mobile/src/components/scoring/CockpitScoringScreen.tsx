import {
  BatsmanPickerRole,
  DEFAULT_OVERLAY_THEME,
  scorecardHasBallByBall,
  type AuthUser,
  type BatsmanPickerRole as BatsmanPickerRoleValue,
  type InningsScorecard,
  type MatchDetail,
  type ScorecardResponse,
} from '@acc/types';
import type { IncomingCreaseSlot } from '@acc/api-client';
import { isMatchScoringAllowed } from '@acc/api-client';
import type {
  BatterPickRequest,
  DeliveryBody,
  LiveScoring,
  LiveScoringAdapters,
  PickDialogUi,
} from '@acc/scoring';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CockpitHeaderMenus } from './cockpit/CockpitHeaderMenus';
import { CockpitLogoutHeaderButton } from './cockpit/CockpitLogoutHeaderButton';
import { CockpitSettingsHeaderButton } from './cockpit/CockpitSettingsModal';
import {
  ConfirmNextBowlerDialog,
  EndOverConfirmDialog,
  upcomingOverNumber,
} from './cockpit/EndOverFlowDialogs';
import { ScoringCockpit } from './cockpit/ScoringCockpit';
import { SelectBatsmanDialog } from './cockpit/SelectBatsmanDialog';
import {
  canCaptureBoundaryClips,
  findLatestAutoClipDeliveryId,
  isAutoClipWorthy,
  scheduleBoundaryClipCapture,
} from './cockpit/boundary-clip-capture';
import { hasAscObsBridge } from '../../lib/asc-broadcast-bridge';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';
import type { AscBroadcastApi, AscObsBridge } from '../../types/asc-broadcast';

/** What the cockpit host can do beyond a plain desktop browser. */
export type CockpitCapabilities = {
  /** OBS bridge (ASC Broadcast only). */
  obs: AscObsBridge | undefined;
  /** Broadcast overlay controls (theme menu, start over / new match). */
  overlays: boolean;
  /** Auto boundary clips via OBS replay buffer. */
  clips: boolean;
  /** Electron window API (return to Match-ID entry, logout). */
  nativeWindow: AscBroadcastApi | undefined;
};

export function cockpitCapabilities(): CockpitCapabilities {
  const nativeWindow = hasAscObsBridge() ? window.ascBroadcast : undefined;
  return {
    obs: nativeWindow?.obs,
    overlays: nativeWindow != null,
    clips: canCaptureBoundaryClips(),
    nativeWindow,
  };
}

type BatsmanDialogState = {
  role: BatsmanPickerRoleValue;
  otherSlotUserId: string | null;
  incomingSlot: IncomingCreaseSlot | null;
};

/**
 * Cockpit-only flow state (End Over confirm → next bowler, Select Batsman modal, settings).
 * Lives in the route above the mobile/cockpit switch so it survives a resize, as before.
 * `getScoring` is read lazily: the hook's adapters are built before `useLiveScoring` runs.
 */
export function useCockpitScoring(
  capabilities: CockpitCapabilities,
  getScoring: () => LiveScoring,
) {
  const [showCockpitSettings, setShowCockpitSettings] = useState(false);
  const [showObsSettings, setShowObsSettings] = useState(false);
  /**
   * End-of-over UI (ball already saved): confirm → pick next bowler.
   * `endOverFinishedBowlerId` is the bowler who just completed the over (consecutive rule).
   */
  const [endOverStep, setEndOverStep] = useState<'confirm' | 'bowler' | null>(null);
  const [endOverFinishedBowlerId, setEndOverFinishedBowlerId] = useState<string | null>(null);
  const [endOverConfirming, setEndOverConfirming] = useState(false);
  /** Select Batsman as a modal instead of the full-page route. */
  const [batsmanDialog, setBatsmanDialog] = useState<BatsmanDialogState | null>(null);
  const [batsmanDialogConfirming, setBatsmanDialogConfirming] = useState(false);

  const { obs } = capabilities;
  useEffect(() => {
    if (!obs) return;
    return obs.onOpenSettings(() => setShowObsSettings(true));
  }, [obs]);

  /** Recovery / end-over: Next Bowler dialog without navigating to the full-page picker. */
  function openNextBowlerDialog(liveInnings: InningsScorecard): void {
    const scoring = getScoring();
    if (!scoring.matchId || !liveInnings.inningsId) return;
    if (endOverStep != null) return;
    if (!isMatchScoringAllowed(scoring.match)) {
      scoring.showScoringBlocked();
      return;
    }
    scoring.suppressBowlerPrompt(null);
    if (endOverFinishedBowlerId == null) {
      const lastWithBowler = [...liveInnings.timeline].reverse().find((entry) => entry.bowlerId);
      setEndOverFinishedBowlerId(lastWithBowler?.bowlerId ?? null);
    }
    setEndOverStep('bowler');
  }

  function clearEndOverFlow(opts: { suppressBowlerAutoPrompt?: boolean } = {}): void {
    if (opts.suppressBowlerAutoPrompt) {
      const { inn, suppressBowlerPrompt } = getScoring();
      if (inn) suppressBowlerPrompt(inn.legalBalls);
    }
    setEndOverStep(null);
    setEndOverFinishedBowlerId(null);
    setEndOverConfirming(false);
  }

  /** After the 6th legal ball is saved, open End Over confirm. */
  function openEndOverConfirmAfterSavedBall(finishedBowlerId: string | null): void {
    if (endOverStep != null) return;
    getScoring().suppressBowlerPrompt(null);
    setEndOverFinishedBowlerId(finishedBowlerId);
    setEndOverStep('confirm');
  }

  function scheduleClipAfterDelivery(body: DeliveryBody, updated: ScorecardResponse): void {
    const scoring = getScoring();
    const { matchId } = scoring;
    if (!matchId) return;
    const inningsId = updated.innings.at(-1)?.inningsId;
    if (!inningsId) return;
    if (!scorecardHasBallByBall(updated) || !isAutoClipWorthy(body)) return;
    const deliveryId = findLatestAutoClipDeliveryId(updated);
    if (!deliveryId) return;
    scheduleBoundaryClipCapture({
      matchId,
      match: scoring.match,
      card: updated,
      inningsId,
      deliveryId,
      getExpectedVersion: () => scoring.getCard()?.version ?? updated.version,
      onAttached: (attached) => {
        const current = scoring.getCard();
        if (!current || attached.version >= current.version) {
          scoring.syncFromCard(attached, { promptBowlers: false });
        }
      },
    });
  }

  const adapters = {
    requestBatterPick: ({ role, otherSlotUserId, incomingSlot }: BatterPickRequest): void => {
      setBatsmanDialog((current) => current ?? { role, otherSlotUserId, incomingSlot });
    },
    requestNextOverBowler: openNextBowlerDialog,
    onOverBoundaryAfterSave: openEndOverConfirmAfterSavedBall,
    ...(capabilities.clips ? { scheduleClipAfterDelivery } : {}),
  } satisfies Partial<LiveScoringAdapters>;

  const batsmanPickUi: PickDialogUi = {
    setConfirming: setBatsmanDialogConfirming,
    close: () => setBatsmanDialog(null),
  };

  return {
    showCockpitSettings,
    setShowCockpitSettings,
    showObsSettings,
    setShowObsSettings,
    endOverStep,
    setEndOverStep,
    endOverFinishedBowlerId,
    endOverConfirming,
    batsmanDialog,
    setBatsmanDialog,
    batsmanDialogConfirming,
    adapters,
    batsmanPickUi,
    clearEndOverFlow,
    commitEndOverWithBowler: (nextBowlerId: string): Promise<void> =>
      getScoring().setNextOverBowler(nextBowlerId, {
        setConfirming: setEndOverConfirming,
        close: () => clearEndOverFlow(),
      }),
  };
}

export type CockpitScoring = ReturnType<typeof useCockpitScoring>;

export function CockpitHeaderTrailing({
  scoring,
  cockpit,
  capabilities,
  match,
  onNewMatch,
}: {
  scoring: LiveScoring;
  cockpit: CockpitScoring;
  capabilities: CockpitCapabilities;
  match: MatchDetail;
  onNewMatch: () => void;
}): React.ReactElement {
  function handleStartOver(): void {
    const { matchId, card } = scoring;
    if (!matchId || !card) return;
    const expectedVersion = card.version;
    confirmDestructiveDeleteAlert({
      title: 'Start over?',
      message:
        'This permanently deletes every ball and innings for this match and clears the toss. ' +
        'The match returns to Playing 11 Locked and the toss must be recorded again.',
      onConfirm: () => scoring.startOver(expectedVersion),
    });
  }

  return (
    <View className="flex-row items-center gap-1">
      {capabilities.overlays ? (
        <CockpitHeaderMenus
          overlayTheme={match.overlayTheme ?? DEFAULT_OVERLAY_THEME}
          onStartOver={handleStartOver}
          onNewMatch={onNewMatch}
          onOpenObsSettings={() => cockpit.setShowObsSettings(true)}
        />
      ) : null}
      <CockpitSettingsHeaderButton onPress={() => cockpit.setShowCockpitSettings(true)} />
      {capabilities.nativeWindow ? <CockpitLogoutHeaderButton /> : null}
    </View>
  );
}

export interface CockpitScoringScreenProps {
  scoring: LiveScoring;
  cockpit: CockpitScoring;
  matchId: string;
  match: MatchDetail;
  user: AuthUser | null;
  /** Hook keypad gate plus the open End Over step. */
  keypadNotReady: boolean;
  /** Any sheet / cockpit dialog open — keyboard shortcuts off. */
  dialogOpen: boolean;
}

/** Desktop / ASC Broadcast scoring body. */
export function CockpitScoringScreen({
  scoring,
  cockpit,
  matchId,
  match,
  user,
  keypadNotReady,
  dialogOpen,
}: CockpitScoringScreenProps): React.ReactElement {
  const { card, inn, strikerId, nonStrikerId, bowlerId, keypadBusy, sheetRefs } = scoring;
  const inningsLabels = card?.display.innings.find(
    (row) => inn?.inningsId != null && row.inningsId === inn.inningsId,
  );
  const battingTeamName = inningsLabels?.battingTeamName ?? match.homeTeamName ?? 'Batting';
  const bowlingTeamName =
    inningsLabels?.bowlingTeamName ??
    match.awayTeamName ??
    match.externalOpponentName ??
    'Bowling';

  return (
    <ScoringCockpit
      matchId={matchId}
      match={match}
      card={card}
      innings={inn}
      user={user}
      nameOf={scoring.nameOf}
      battingTeamName={battingTeamName}
      bowlingTeamName={bowlingTeamName}
      strikerId={strikerId}
      nonStrikerId={nonStrikerId}
      bowlerId={bowlerId}
      strikerCard={inn?.batters.find((b) => b.playerId === strikerId)}
      nonStrikerCard={inn?.batters.find((b) => b.playerId === nonStrikerId)}
      bowlerCard={inn?.bowlers.find((b) => b.playerId === bowlerId)}
      battingXi={scoring.battingSquad}
      bowlingXi={scoring.bowlingSquad}
      keypadDisabled={keypadNotReady || !inn}
      keypadBusy={keypadBusy}
      keyboardEnabled={!keypadNotReady && !keypadBusy && !dialogOpen && Boolean(inn)}
      error={scoring.displayError}
      saveStatus={scoring.saveStatus}
      onRetrySave={() => {
        void scoring.retryFailedWrite();
      }}
      onDiscardSave={scoring.discardFailedWrite}
      pendingLabel={scoring.pendingBallLabel}
      pendingFailed={scoring.pendingFailed}
      prompt={scoring.scoringPrompt}
      resultLine={scoring.completedResultLine}
      onRuns={scoring.recordRuns}
      onWide={scoring.recordWide}
      onNoBall={scoring.recordNoBall}
      onBye={scoring.recordBye}
      onLegBye={scoring.recordLegBye}
      onWicket={scoring.openWicketSheet}
      onOpenCatchDrop={() => sheetRefs.catchDrop.current?.present()}
      onOpenBonus={() => sheetRefs.bonus.current?.present()}
      onOpenMore={scoring.rainPaused ? () => undefined : () => sheetRefs.more.current?.present()}
      onPenalty={() => scoring.handleMoreSelect('PENALTY')}
      onUndo={scoring.undo}
      onSelectStriker={(userId) =>
        scoring.selectBatterInline('striker', userId, cockpit.batsmanPickUi)
      }
      onSelectNonStriker={(userId) =>
        scoring.selectBatterInline('nonStriker', userId, cockpit.batsmanPickUi)
      }
      onSelectBowler={(userId) => scoring.selectBowlerInline(userId)}
      needsIncomingBatter={scoring.needsIncomingBatter}
      onPickIncomingBatter={scoring.openIncomingBatterFromWicketSheet}
      working={keypadBusy}
      onSetShotPlacement={scoring.setShotPlacement}
      onTossRecorded={() => scoring.load()}
    />
  );
}

/** End Over confirm → Next Bowler, and the Select Batsman modal. */
export function CockpitScoringDialogs({
  scoring,
  cockpit,
  matchId,
  inningsId,
  inn,
}: {
  scoring: LiveScoring;
  cockpit: CockpitScoring;
  matchId: string;
  inningsId: string;
  inn: InningsScorecard;
}): React.ReactElement {
  return (
    <>
      <EndOverConfirmDialog
        visible={cockpit.endOverStep === 'confirm'}
        onNo={() => {
          // Ball already saved — dismiss confirm; scorer can reopen via bowler pick.
          cockpit.clearEndOverFlow({ suppressBowlerAutoPrompt: true });
        }}
        onYes={() => {
          cockpit.setEndOverStep('bowler');
        }}
      />
      <ConfirmNextBowlerDialog
        visible={cockpit.endOverStep === 'bowler'}
        matchId={matchId}
        inningsId={inningsId}
        upcomingOver={upcomingOverNumber(inn.legalBalls)}
        previousOverBowlerId={
          cockpit.endOverFinishedBowlerId ?? inn.currentBowlerId ?? scoring.bowlerId
        }
        confirming={cockpit.endOverConfirming}
        onCancel={() => {
          cockpit.clearEndOverFlow({ suppressBowlerAutoPrompt: true });
        }}
        onConfirm={(nextBowlerId) => {
          void cockpit.commitEndOverWithBowler(nextBowlerId);
        }}
      />
      <SelectBatsmanDialog
        visible={cockpit.batsmanDialog != null}
        matchId={matchId}
        inningsId={inningsId}
        role={cockpit.batsmanDialog?.role ?? BatsmanPickerRole.Incoming}
        otherSlotUserId={cockpit.batsmanDialog?.otherSlotUserId ?? null}
        incomingSlot={cockpit.batsmanDialog?.incomingSlot ?? null}
        confirming={cockpit.batsmanDialogConfirming}
        onCancel={() => {
          scoring.suppressIncomingBatterPrompt();
          cockpit.setBatsmanDialog(null);
        }}
        onConfirm={(result) => {
          scoring.applyBatsmanPick(
            {
              kind: 'batsman',
              role: result.role,
              userId: result.userId,
              ...(result.incomingSlot ? { incomingSlot: result.incomingSlot } : {}),
            },
            cockpit.batsmanPickUi,
          );
        }}
      />
    </>
  );
}

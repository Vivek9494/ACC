import {
  BatsmanPickerRole,
  DEFAULT_OVERLAY_THEME,
  scorecardHasBallByBall,
  type AuthUser,
  type BatsmanPickerRole as BatsmanPickerRoleValue,
  type InningsScorecard,
  type MatchDetail,
  PREVIOUS_OVER_BOWLER_HINT,
  type ScorecardResponse,
} from '@acc/types';
import type { IncomingCreaseSlot } from '@acc/api-client';
import { isMatchScoringAllowed } from '@acc/api-client';
import {
  needsBowlerSelection,
  type BatterPickRequest,
  type DeliveryBody,
  type LiveScoring,
  type LiveScoringAdapters,
  type PickDialogUi,
} from '@acc/scoring';
import { useEffect, useState } from 'react';
import type { CockpitLayoutControls } from './cockpit/cockpit-layout';
import { matchesMenuItems, overlayMenuItems } from './cockpit/cockpit-menu-items';
import type { CockpitMenuActions } from './cockpit/CockpitLayoutMenu';
import {
  ConfirmNextBowlerDialog,
  EndOverConfirmDialog,
  upcomingOverNumber,
} from './cockpit/EndOverFlowDialogs';
import { ScoringCockpit } from './cockpit/ScoringCockpit';
import { SelectBatsmanDialog } from './cockpit/SelectBatsmanDialog';
import {
  findLatestAutoClipDeliveryId,
  isAutoClipWorthy,
  scheduleBoundaryClipCapture,
} from './cockpit/boundary-clip-capture';
import type { ScoringSheets } from './useScoringSheets';
import type { CockpitCapabilities } from '../../lib/cockpit-environment';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';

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

  /**
   * Every cockpit bowler change (never the mobile route): at an over end still waiting for
   * a bowler, End Over confirm → Next Bowler; otherwise (opening bowler, mid-over swap)
   * straight to Next Bowler. The last bowler in the timeline is disabled.
   */
  function openBowlerChange(liveInnings: InningsScorecard | null): void {
    const scoring = getScoring();
    if (!scoring.matchId || !liveInnings?.inningsId || liveInnings.closed) return;
    if (endOverStep != null) return;
    if (!isMatchScoringAllowed(scoring.match)) {
      scoring.showScoringBlocked();
      return;
    }
    scoring.suppressBowlerPrompt(null);
    const lastWithBowler = [...liveInnings.timeline].reverse().find((entry) => entry.bowlerId);
    setEndOverFinishedBowlerId((current) => current ?? lastWithBowler?.bowlerId ?? null);
    setEndOverStep(
      needsBowlerSelection(liveInnings, liveInnings.currentBowlerId) ? 'confirm' : 'bowler',
    );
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
    requestBowlerPick: (): void => openBowlerChange(getScoring().inn),
    requestNextOverBowler: openBowlerChange,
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

/** Matches ▾ Start Over: confirm, then wipe every ball and the toss. */
function confirmStartOver(scoring: LiveScoring): void {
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

/** Hamburger menu entries: Matches, Overlay, OBS Settings, Settings. */
export function cockpitMenuActions({
  scoring,
  cockpit,
  capabilities,
  match,
  onNewMatch,
}: {
  scoring: LiveScoring;
  cockpit: CockpitScoring;
  capabilities: CockpitCapabilities;
  match: MatchDetail | null;
  onNewMatch: () => void;
}): CockpitMenuActions {
  const overlays = capabilities.overlays && match != null;
  return {
    matches: overlays ? matchesMenuItems(() => confirmStartOver(scoring), onNewMatch) : null,
    overlay: overlays ? overlayMenuItems(match.overlayTheme ?? DEFAULT_OVERLAY_THEME) : null,
    onOpenObsSettings: overlays ? () => cockpit.setShowObsSettings(true) : null,
    onOpenSettings: () => cockpit.setShowCockpitSettings(true),
  };
}

export interface CockpitScoringScreenProps {
  scoring: LiveScoring;
  sheets: ScoringSheets;
  matchId: string;
  match: MatchDetail;
  user: AuthUser | null;
  /** Hook keypad gate plus the open End Over step. */
  keypadNotReady: boolean;
  /** Any sheet / cockpit dialog open — keyboard shortcuts off. */
  dialogOpen: boolean;
  layout: CockpitLayoutControls;
}

/** Desktop / ASC Broadcast scoring body. */
export function CockpitScoringScreen({
  scoring,
  sheets,
  matchId,
  match,
  user,
  keypadNotReady,
  dialogOpen,
  layout,
}: CockpitScoringScreenProps): React.ReactElement {
  const { card, inn, strikerId, nonStrikerId, bowlerId, keypadBusy } = scoring;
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
      onWicket={sheets.openWicketSheet}
      onOpenCatchDrop={() => sheets.refs.catchDrop.current?.present()}
      onOpenBonus={() => sheets.refs.bonus.current?.present()}
      onOpenMore={scoring.rainPaused ? () => undefined : () => sheets.refs.more.current?.present()}
      onPenalty={() => sheets.handleMoreSelect('PENALTY')}
      onUndo={scoring.undo}
      onPickStriker={() => scoring.openBatsmanPicker('striker')}
      onPickNonStriker={() => scoring.openBatsmanPicker('nonStriker')}
      onPickBowler={() => scoring.openBowlerPicker()}
      needsIncomingBatter={scoring.needsIncomingBatter}
      onPickIncomingBatter={scoring.openIncomingBatterFromWicketSheet}
      working={keypadBusy}
      onSetShotPlacement={scoring.setShotPlacement}
      onTossRecorded={() => scoring.load()}
      layout={layout}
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
        disabledReason={inn.legalBalls % 6 === 0 ? PREVIOUS_OVER_BOWLER_HINT : 'Current bowler'}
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
        onCancel={() => cockpit.setBatsmanDialog(null)}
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

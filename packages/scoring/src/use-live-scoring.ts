/**
 * Live-scoring brain shared by the mobile and cockpit screens: load, crease sync,
 * the write pipeline (save / 409 recovery / retry / discard / targeted undo),
 * wicket + incoming batter, admin mutations, end innings and auto-prompts.
 *
 * Handlers are plain functions rebuilt every render (as they were in score.tsx):
 * an async action keeps the state and adapters of the render that started it.
 */
import {
  BatsmanPickerRole,
  DeliveryType,
  DismissalType,
  isBowlerCreditedStrikerOutFlow,
  MatchSquadRole,
  MatchState,
  resolveOversAllotment,
  WicketFlowType,
  STANDARD_MATCH_PENALTY_RUNS,
  type InningsScorecard,
  type ScorecardResponse,
  type ScorerRevokedReason,
  type SquadPlayerView,
} from '@acc/types';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import {
  ApiRequestError,
  buildNoBallDelivery,
  buildRunOutDelivery,
  deliverySaveLabel,
  endInnings,
  enterScoringSession,
  getMatch,
  getScorecard,
  incomingBatterAutoPromptKey,
  isMatchScoringAllowed,
  isScoringNotAllowedError,
  isScoringNotAllowedMessage,
  recordDelivery,
  resetMatchScoring,
  SCORING_NOT_ALLOWED_MESSAGE,
  scoringWriteErrorMessage,
  setDeliveryShotPlacement,
  setDlsTarget,
  setInningsParticipants,
  setOversAllotted,
  startScoring,
  undoLastDelivery,
  useMatchScorerRevokeListener,
  type BattingSlotPick,
  type IncomingCreaseSlot,
  type NoBallDeliverySelection,
  type PendingScoringWrite,
} from '@acc/api-client';

import {
  beginExplicitPickerNavigation,
  clearPickerNavigationGuard,
  handlePickerDismissWithoutSelection,
  isPickerAutoPromptSuppressed,
} from './picker-navigation';
import {
  completedResultLine,
  isInningsTransitionPending,
  lastTimelineDeliveryId,
  needIncomingBatter,
  needOpeningBatters,
  needsBowlerSelection,
  scoringPrompt,
} from './prompts';
import { initialLiveScoringState, scoringReducer, type ScoringSheet } from './scoring-reducer';
import {
  type DeliveryBody,
  type MoreOptionsAction,
  type PromptOpts,
  type ScoringSaveStatus,
  type SheetHandle,
  type WicketConfirmOutcome,
  type WicketDismissalResult,
  type WicketSheetHandle,
} from './types';
import {
  deliverySaveMeta,
  participantsBodyFromPick,
  scoringWriteFailureMessage,
  undoConflictRetry,
  withLiveCrease,
} from './writes';

export type BatterPickRequest = {
  matchId: string;
  inningsId: string;
  role: BatsmanPickerRole;
  otherSlotUserId: string | null;
  incomingSlot: IncomingCreaseSlot | null;
};

export type BowlerPickRequest = {
  matchId: string;
  inningsId: string;
  selectedBowlerId: string | null;
};

/** Mode differences (route vs modal, Electron) — the hook never checks the platform. */
export type LiveScoringAdapters = {
  /** Open a batter picker; shared guards already passed. */
  requestBatterPick: (request: BatterPickRequest) => void;
  /** Open the full bowler picker; shared guards already passed. */
  requestBowlerPick: (request: BowlerPickRequest) => void;
  /** Next-over bowler UI at an over boundary. Omitted → {@link requestBowlerPick}. */
  requestNextOverBowler?: (live: InningsScorecard) => void;
  /**
   * The over's 6th legal ball saved and the next over needs a bowler. When set, the
   * bowler auto-prompt is held so this flow (cockpit End Over) opens instead.
   */
  onOverBoundaryAfterSave?: (finishedBowlerId: string | null) => void;
  /** The wicket sheet's Next batter step takes over — close any batter picker. */
  dismissBatterPick?: () => void;
  /** The final innings ended and the match is Completed. */
  onMatchCompleted: () => void;
  scheduleClipAfterDelivery?: (body: DeliveryBody, updated: ScorecardResponse) => void;
  /** A scoring write landed (haptics). */
  onSaved?: () => void;
};

export type LiveScoringSession = {
  userId: string | undefined;
  /** Load only once auth has settled — never call protected APIs while loading/unauthenticated. */
  authenticated: boolean;
  /** Router focus hook; injected so it keeps its place before the prompt effects. */
  useFocusEffect: (effect: () => void) => void;
  /** Result a picker route left for this screen. */
  consumeRoutePick: () => BattingSlotPick | null;
  /** Put a pick back when the scorecard is not ready to apply it. */
  restoreRoutePick: (pick: BattingSlotPick) => void;
};

/** Dialog chrome around a participants write (cockpit Select Batsman / Next Bowler). */
export type PickDialogUi = {
  setConfirming?: (confirming: boolean) => void;
  close?: () => void;
};

export type LiveScoring = ReturnType<typeof useLiveScoring>;

export function useLiveScoring(
  matchId: string | undefined,
  session: LiveScoringSession,
  adapters: LiveScoringAdapters,
) {
  const [state, dispatch] = useReducer(scoringReducer, undefined, initialLiveScoringState);
  const { match, card, loading, working, error, saveStatus, strikerId, nonStrikerId, bowlerId } =
    state;

  const sheetRefs = {
    wicket: useRef<WicketSheetHandle>(null),
    bonus: useRef<SheetHandle>(null),
    legByes: useRef<SheetHandle>(null),
    byes: useRef<SheetHandle>(null),
    wide: useRef<SheetHandle>(null),
    noBall: useRef<SheetHandle>(null),
    catchDrop: useRef<SheetHandle>(null),
    more: useRef<SheetHandle>(null),
    shortRun: useRef<SheetHandle>(null),
    penalty: useRef<SheetHandle>(null),
    changeTarget: useRef<SheetHandle>(null),
    changeOvers: useRef<SheetHandle>(null),
    changeTargetBlocked: useRef<SheetHandle>(null),
    endInnings: useRef<SheetHandle>(null),
  };
  /** While the wicket sheet is open it owns the next-batter step — skip auto-prompt. */
  const wicketSheetOpenRef = useRef(false);
  const endInningsPromptDismissedRef = useRef(false);
  const pendingBatsmanPickerRef = useRef(false);
  const pendingBowlerRef = useRef(false);
  /** True while the wicket sheet's next-batter save is in flight. */
  const incomingBatterSaveInFlightRef = useRef(false);
  /** Suppress auto incoming-batsman prompt after user backs out of the picker. */
  const batsmanAutoPromptSuppressedKeyRef = useRef<string | null>(null);
  /** Suppress auto bowler prompt after user backs out of picker at this legalBalls count. */
  const bowlerAutoPromptSuppressedForBallsRef = useRef<number | null>(null);
  const skipNextFocusLoadRef = useRef(true);
  const cardRef = useRef<ScorecardResponse | null>(null);
  cardRef.current = card;
  const pendingWriteRef = useRef<PendingScoringWrite | null>(null);

  const holdsOverEnd = adapters.onOverBoundaryAfterSave != null;

  function setWorking(value: boolean): void {
    dispatch({ type: 'SET_WORKING', working: value });
  }
  function setError(value: string | null): void {
    dispatch({ type: 'SET_ERROR', error: value });
  }
  function setSaveStatus(value: ScoringSaveStatus): void {
    dispatch({ type: 'SET_SAVE_STATUS', saveStatus: value });
  }
  function setSheetOpen(sheet: ScoringSheet, open: boolean): void {
    dispatch({ type: 'SET_SHEET', sheet, open });
  }

  const dismissScoringBlocked = useCallback(() => {
    dispatch({ type: 'SCORING_BLOCKED_DISMISSED' });
  }, []);

  const showScoringBlocked = useCallback((message: string = SCORING_NOT_ALLOWED_MESSAGE) => {
    dispatch({ type: 'SCORING_BLOCKED', message });
  }, []);

  const reportWriteError = useCallback(
    (err: unknown, fallback: string): void => {
      if (err instanceof ApiRequestError && isScoringNotAllowedError(err)) {
        showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
        return;
      }
      if (err instanceof ApiRequestError) {
        dispatch({ type: 'SET_ERROR', error: scoringWriteErrorMessage(err) });
        return;
      }
      dispatch({ type: 'SET_ERROR', error: fallback });
    },
    [showScoringBlocked],
  );

  const load = useCallback(async () => {
    if (!matchId) return;
    dispatch({ type: 'LOAD_START' });
    try {
      await enterScoringSession(matchId);
      const [m, c] = await Promise.all([getMatch(matchId).catch(() => null), getScorecard(matchId)]);
      dispatch({ type: 'LOAD_SUCCESS', match: m, card: c });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 403) {
        dispatch({ type: 'LOAD_BLOCKED', message: err.message });
      } else {
        dispatch({
          type: 'LOAD_FAILED',
          message: err instanceof ApiRequestError ? err.message : 'Could not load match.',
        });
      }
    }
  }, [matchId]);

  useEffect(() => {
    if (!session.authenticated) {
      return;
    }
    void load();
  }, [load, session.authenticated]);

  const handleScorerRevoked = useCallback((reason?: ScorerRevokedReason) => {
    dispatch({ type: 'SCORER_REVOKED', reason });
  }, []);

  const dismissScorerRevoked = useCallback(() => {
    dispatch({ type: 'SCORER_REVOKED_DISMISSED' });
  }, []);

  useMatchScorerRevokeListener(matchId, session.userId, handleScorerRevoked);

  const inn = card?.innings.at(-1) ?? null;

  const canCompleteScoringSetup =
    !inn &&
    match?.state === 'LIVE' &&
    match.tossWinner != null &&
    match.tossDecision != null;

  async function completeScoringSetup(): Promise<void> {
    if (!matchId || !match?.tossWinner || !match.tossDecision) {
      return;
    }
    setWorking(true);
    setError(null);
    try {
      await startScoring(matchId, {
        tossWinner: match.tossWinner,
        decision: match.tossDecision,
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not open the first innings.');
    } finally {
      setWorking(false);
    }
  }

  async function startOver(expectedVersion: number): Promise<void> {
    if (!matchId) return;
    try {
      await resetMatchScoring(matchId, { expectedVersion });
      dispatch({ type: 'CLEAR_CREASE' });
      await load();
    } catch (err) {
      reportWriteError(err, 'Could not start over.');
      throw err;
    }
  }

  function openWicketSheet(): void {
    wicketSheetOpenRef.current = true;
    setSheetOpen('wicket', true);
    sheetRefs.wicket.current?.present();
  }

  function wicketSheetOpened(): void {
    wicketSheetOpenRef.current = true;
    setSheetOpen('wicket', true);
  }

  /** Crease needs the next batter — always the wicket sheet's Next batter step (never Select Batsman). */
  function openIncomingBatterFromWicketSheet(): void {
    if (incomingBatterSaveInFlightRef.current) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    batsmanAutoPromptSuppressedKeyRef.current = null;
    adapters.dismissBatterPick?.();
    wicketSheetOpenRef.current = true;
    setSheetOpen('wicket', true);
    // Re-present even if the sheet is already open (failed wicket → Retry left it on details).
    sheetRefs.wicket.current?.presentIncoming();
  }

  function closeWicketSheetState(): void {
    wicketSheetOpenRef.current = false;
    setSheetOpen('wicket', false);
    // Do NOT auto-open Select Batsman here. After a wicket the sheet owns the
    // next-batter step; abandoning it leaves the crease empty until the scorer
    // taps the bat icon / empty crease (openIncomingBatterFromWicketSheet).
  }

  function openBatsmanPicker(
    role: 'striker' | 'nonStriker' | 'incoming',
    liveInnings: InningsScorecard | null = inn,
  ): void {
    if (!matchId || !liveInnings?.inningsId || pendingBatsmanPickerRef.current) return;
    // Post-wicket vacant crease: wicket sheet Next batter only — never Select Batsman.
    if (needIncomingBatter(liveInnings)) {
      openIncomingBatterFromWicketSheet();
      return;
    }
    if (wicketSheetOpenRef.current || incomingBatterSaveInFlightRef.current) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    const pickerRole =
      role === 'striker'
        ? BatsmanPickerRole.Striker
        : role === 'nonStriker'
          ? BatsmanPickerRole.NonStriker
          : BatsmanPickerRole.Incoming;
    const otherSlotUserId =
      pickerRole === BatsmanPickerRole.Striker
        ? nonStrikerId
        : pickerRole === BatsmanPickerRole.NonStriker
          ? strikerId
          : strikerId ?? nonStrikerId;
    const incomingSlot =
      role === 'incoming'
        ? !liveInnings.currentStrikerId
          ? 'striker'
          : !liveInnings.currentNonStrikerId
            ? 'nonStriker'
            : null
        : null;

    batsmanAutoPromptSuppressedKeyRef.current = null;
    adapters.requestBatterPick({
      matchId,
      inningsId: liveInnings.inningsId,
      role: pickerRole,
      otherSlotUserId: otherSlotUserId ?? null,
      incomingSlot,
    });
  }

  function openBatsmanPickerFromBatIcon(): void {
    if (inn && needIncomingBatter(inn)) {
      openIncomingBatterFromWicketSheet();
      return;
    }
    openBatsmanPicker('striker');
  }

  function promptBowlerIfNeeded(live: InningsScorecard): void {
    if (!needsBowlerSelection(live, live.currentBowlerId)) return;
    if (isPickerAutoPromptSuppressed(bowlerAutoPromptSuppressedForBallsRef, live.legalBalls)) return;
    if (adapters.requestNextOverBowler) {
      adapters.requestNextOverBowler(live);
      return;
    }
    openBowlerPicker(live);
  }

  function openBowlerPicker(liveInnings: InningsScorecard | null = inn): void {
    if (!matchId || !liveInnings?.inningsId || pendingBowlerRef.current) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    if (
      adapters.requestNextOverBowler &&
      needsBowlerSelection(liveInnings, bowlerId ?? liveInnings.currentBowlerId)
    ) {
      adapters.requestNextOverBowler(liveInnings);
      return;
    }
    adapters.requestBowlerPick({ matchId, inningsId: liveInnings.inningsId, selectedBowlerId: bowlerId });
  }

  /** Route pickers: guard against focus reload and re-prompt until the screen regains focus. */
  function beginRoutePicker(kind: 'batsman' | 'bowler'): void {
    if (kind === 'batsman') {
      beginExplicitPickerNavigation(
        pendingBatsmanPickerRef,
        batsmanAutoPromptSuppressedKeyRef,
        skipNextFocusLoadRef,
      );
    } else {
      beginExplicitPickerNavigation(
        pendingBowlerRef,
        bowlerAutoPromptSuppressedForBallsRef,
        skipNextFocusLoadRef,
      );
    }
  }

  function suppressBowlerPrompt(legalBalls: number | null): void {
    bowlerAutoPromptSuppressedForBallsRef.current = legalBalls;
  }

  /** Batter picker dismissed while a crease is vacant — don't auto re-prompt for this state. */
  function suppressIncomingBatterPrompt(): void {
    if (inn && needIncomingBatter(inn)) {
      batsmanAutoPromptSuppressedKeyRef.current = incomingBatterAutoPromptKey(inn);
    }
  }

  function syncFromCard(updated: ScorecardResponse, opts: PromptOpts = {}): void {
    const { promptBowlers = true } = opts;
    // Keep the ref in sync immediately — callers (e.g. closeWicketSheetState)
    // may read it before the next render applies the new card.
    cardRef.current = updated;
    dispatch({ type: 'SYNC_CARD', card: updated, match });
    const live = updated.innings.at(-1);
    if (!live) return;
    if (!needIncomingBatter(live)) {
      clearPickerNavigationGuard(pendingBatsmanPickerRef, batsmanAutoPromptSuppressedKeyRef);
    }
    if (live.currentBowlerId) {
      clearPickerNavigationGuard(pendingBowlerRef, bowlerAutoPromptSuppressedForBallsRef);
    }
    if (promptBowlers && !needIncomingBatter(live)) {
      promptBowlerIfNeeded(live);
    }
  }

  /** Inline crease pick — same setInningsParticipants write as the full-page batsman picker. */
  function selectBatterInline(
    role: 'striker' | 'nonStriker',
    userId: string,
    ui: PickDialogUi = {},
  ): void {
    if (inn && needIncomingBatter(inn)) {
      openIncomingBatterFromWicketSheet();
      return;
    }
    applyBatsmanPick(
      {
        kind: 'batsman',
        role: role === 'striker' ? BatsmanPickerRole.Striker : BatsmanPickerRole.NonStriker,
        userId,
      },
      ui,
    );
  }

  /** Select Batsman dialog / inline pick — same write path as the full-page picker. */
  function applyBatsmanPick(pick: BattingSlotPick, ui: PickDialogUi = {}): void {
    const snapshot = card;
    const liveInnings = inn;
    const inningsId = liveInnings?.inningsId;
    if (!matchId || !snapshot || !inningsId) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    dispatch({ type: 'APPLY_PICK', pick });
    if (pick.kind === 'batsman') {
      if (pick.incomingSlot === 'striker' || pick.role === BatsmanPickerRole.Striker) {
        dispatch({ type: 'SET_CREASE', strikerId: pick.userId });
      } else if (pick.incomingSlot === 'nonStriker' || pick.role === BatsmanPickerRole.NonStriker) {
        dispatch({ type: 'SET_CREASE', nonStrikerId: pick.userId });
      } else if (!liveInnings?.currentStrikerId) {
        dispatch({ type: 'SET_CREASE', strikerId: pick.userId });
      } else if (!liveInnings?.currentNonStrikerId) {
        dispatch({ type: 'SET_CREASE', nonStrikerId: pick.userId });
      }
    }
    void (async () => {
      setWorking(true);
      ui.setConfirming?.(true);
      setError(null);
      try {
        syncFromCard(
          await setInningsParticipants(
            matchId,
            inningsId,
            participantsBodyFromPick(pick, snapshot.version),
          ),
          { promptBowlers: false },
        );
        ui.close?.();
      } catch (err) {
        if (err instanceof ApiRequestError) {
          if (isScoringNotAllowedError(err)) {
            showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
          } else {
            setError(scoringWriteErrorMessage(err));
          }
          if (err.status === 409) {
            syncFromCard(await getScorecard(matchId), { promptBowlers: false });
            ui.close?.();
          }
        } else {
          setError('Could not save player selection.');
        }
      } finally {
        setWorking(false);
        ui.setConfirming?.(false);
      }
    })();
  }

  /** Inline bowler pick — same setInningsParticipants write as the full-page bowler picker. */
  function selectBowlerInline(userId: string): void {
    const snapshot = card;
    const liveInnings = inn;
    const inningsId = liveInnings?.inningsId;
    if (!matchId || !snapshot || !inningsId) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    const pick: BattingSlotPick = { kind: 'bowler', userId };
    dispatch({ type: 'SET_CREASE', bowlerId: userId });
    void (async () => {
      setWorking(true);
      setError(null);
      try {
        syncFromCard(
          await setInningsParticipants(
            matchId,
            inningsId,
            participantsBodyFromPick(pick, snapshot.version),
          ),
          { promptBowlers: false },
        );
      } catch (err) {
        if (err instanceof ApiRequestError) {
          if (isScoringNotAllowedError(err)) {
            showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
          } else {
            setError(scoringWriteErrorMessage(err));
          }
          if (err.status === 409) {
            syncFromCard(await getScorecard(matchId), { promptBowlers: false });
          } else {
            dispatch({ type: 'SET_CREASE', bowlerId: liveInnings?.currentBowlerId ?? null });
          }
        } else {
          setError('Could not save player selection.');
          dispatch({ type: 'SET_CREASE', bowlerId: liveInnings?.currentBowlerId ?? null });
        }
      } finally {
        setWorking(false);
      }
    })();
  }

  session.useFocusEffect(
    useCallback(() => {
      const pick = session.consumeRoutePick();
      const snapshot = cardRef.current;
      if (pick && matchId) {
        if (snapshot == null) {
          session.restoreRoutePick(pick);
          return;
        }

        const liveInnings = snapshot.innings.at(-1);
        const inningsId = liveInnings?.inningsId;
        if (!inningsId) {
          session.restoreRoutePick(pick);
          setError('Could not save player selection — innings not found.');
          return;
        }

        if (pick.kind === 'bowler') {
          dispatch({ type: 'SET_CREASE', bowlerId: pick.userId });
          clearPickerNavigationGuard(pendingBowlerRef, bowlerAutoPromptSuppressedForBallsRef);
        } else {
          dispatch({ type: 'APPLY_PICK', pick });
          clearPickerNavigationGuard(pendingBatsmanPickerRef, batsmanAutoPromptSuppressedKeyRef);
        }

        void (async () => {
          setWorking(true);
          setError(null);
          try {
            syncFromCard(
              await setInningsParticipants(
                matchId,
                inningsId,
                participantsBodyFromPick(pick, snapshot.version),
              ),
              { promptBowlers: false },
            );
          } catch (err) {
            if (err instanceof ApiRequestError) {
              if (isScoringNotAllowedError(err)) {
                showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
              } else {
                setError(scoringWriteErrorMessage(err));
              }
              if (err.status === 409) {
                syncFromCard(await getScorecard(matchId), { promptBowlers: false });
              } else if (pick.kind === 'bowler') {
                dispatch({ type: 'SET_CREASE', bowlerId: liveInnings?.currentBowlerId ?? null });
                if (liveInnings && needsBowlerSelection(liveInnings, liveInnings.currentBowlerId)) {
                  pendingBowlerRef.current = false;
                }
              }
            } else {
              setError('Could not save player selection.');
              if (pick.kind === 'bowler') {
                dispatch({ type: 'SET_CREASE', bowlerId: liveInnings?.currentBowlerId ?? null });
              }
            }
          } finally {
            setWorking(false);
          }
        })();
        return;
      }

      if (pendingBowlerRef.current) {
        const liveOnReturn = cardRef.current?.innings.at(-1);
        handlePickerDismissWithoutSelection(
          pendingBowlerRef,
          bowlerAutoPromptSuppressedForBallsRef,
          liveOnReturn && needsBowlerSelection(liveOnReturn, liveOnReturn.currentBowlerId)
            ? liveOnReturn.legalBalls
            : null,
        );
      }

      if (pendingBatsmanPickerRef.current) {
        const liveOnReturn = cardRef.current?.innings.at(-1);
        handlePickerDismissWithoutSelection(
          pendingBatsmanPickerRef,
          batsmanAutoPromptSuppressedKeyRef,
          liveOnReturn && needIncomingBatter(liveOnReturn)
            ? incomingBatterAutoPromptKey(liveOnReturn)
            : null,
        );
      }

      if (matchId && !loading) {
        if (skipNextFocusLoadRef.current) {
          skipNextFocusLoadRef.current = false;
          return;
        }
        void load();
      }
    }, [load, loading, matchId, showScoringBlocked]),
  );

  const nameOf = useMemo((): ((id: string | null | undefined) => string) => {
    const players = new Map<string, string>();
    if (card?.display.players) {
      for (const [id, label] of Object.entries(card.display.players)) {
        players.set(id, label);
      }
    }
    if (match) {
      for (const squad of match.squads) {
        for (const p of squad.players) players.set(p.userId, `${p.firstName} ${p.lastName}`);
      }
      for (const external of match.externalPlayers ?? []) {
        players.set(external.id, external.name);
      }
    }
    return (id) => (id ? (players.get(id) ?? 'Player') : '—');
  }, [card?.display.players, match]);

  const battingTeamId = inn?.battingTeamId ?? match?.battingFirstTeamId ?? null;
  const bowlingTeamId = inn?.bowlingTeamId ?? match?.bowlingFirstTeamId ?? null;
  const canChangeTarget = Boolean(card?.innings[0]?.closed && card.innings.length >= 2);
  const penaltyTeamOptions = useMemo(() => {
    const options: { teamId: string; label: string }[] = [];
    if (match?.homeTeamId && match.homeTeamName) {
      options.push({ teamId: match.homeTeamId, label: match.homeTeamName });
    }
    if (match?.awayTeamId && match.awayTeamName) {
      options.push({ teamId: match.awayTeamId, label: match.awayTeamName });
    }
    if (options.length === 0 && battingTeamId) {
      options.push({ teamId: battingTeamId, label: 'Batting' });
    }
    if (bowlingTeamId && !options.some((o) => o.teamId === bowlingTeamId)) {
      options.push({ teamId: bowlingTeamId, label: 'Bowling' });
    }
    return options;
  }, [battingTeamId, bowlingTeamId, match?.awayTeamId, match?.awayTeamName, match?.homeTeamId, match?.homeTeamName]);

  const battingSquad = useMemo((): SquadPlayerView[] => {
    if (inn?.battingIsExternal) {
      return (match?.externalPlayers ?? [])
        .slice()
        .sort((a, b) => a.slot - b.slot)
        .map((player) => ({
          userId: player.id,
          firstName: player.name,
          lastName: '',
          role: MatchSquadRole.PlayingXi,
          isActiveImpact: false,
          battingOrder: player.slot,
          playerRole: null,
          isCaptain: false,
          isWicketKeeper: false,
        }));
    }
    const players =
      match?.squads.find((s) => s.teamId === battingTeamId)?.players.filter(
        (p) => p.role === MatchSquadRole.PlayingXi,
      ) ?? [];
    return players
      .slice()
      .sort(
        (a, b) =>
          (a.battingOrder ?? 999) - (b.battingOrder ?? 999) ||
          a.userId.localeCompare(b.userId),
      );
  }, [battingTeamId, inn?.battingIsExternal, match?.externalPlayers, match?.squads]);

  const bowlingSquad = useMemo((): SquadPlayerView[] => {
    if (inn?.bowlingIsExternal) {
      return (match?.externalPlayers ?? [])
        .slice()
        .sort((a, b) => a.slot - b.slot)
        .map((player) => ({
          userId: player.id,
          firstName: player.name,
          lastName: '',
          role: MatchSquadRole.PlayingXi,
          isActiveImpact: false,
          battingOrder: player.slot,
          playerRole: null,
          isCaptain: false,
          isWicketKeeper: false,
        }));
    }
    return (
      match?.squads
        .find((s) => s.teamId === bowlingTeamId)
        ?.players.filter((p) => p.role === MatchSquadRole.PlayingXi) ?? []
    );
  }, [bowlingTeamId, inn?.bowlingIsExternal, match?.externalPlayers, match?.squads]);

  const battersReady = Boolean(strikerId && nonStrikerId);
  const needsIncomingBatter = Boolean(inn && needIncomingBatter(inn));
  const needsOpeningBatters = Boolean(inn && needOpeningBatters(inn));
  const needsBowlerForNewOver = Boolean(
    inn && needsBowlerSelection(inn, bowlerId ?? inn.currentBowlerId) && battersReady,
  );
  const openersReady = battersReady && Boolean(bowlerId);

  useEffect(() => {
    if (loading || !inn?.inningsId || inn.closed) return;
    if (!needsBowlerSelection(inn, bowlerId ?? inn.currentBowlerId)) return;
    if (needsIncomingBatter) return;
    if (pendingBowlerRef.current) return;
    promptBowlerIfNeeded(inn);
  }, [loading, inn?.inningsId, inn?.legalBalls, inn?.closed, inn?.currentBowlerId, bowlerId, needsIncomingBatter]);

  // No auto-navigate to Select Batsman for an empty crease after a wicket —
  // the wicket sheet (or bat-icon tap) owns that. Openers use the batting cards.
  async function applyAdminMutation(action: () => Promise<ScorecardResponse>): Promise<void> {
    if (!matchId || !card) return;
    setWorking(true);
    setError(null);
    try {
      syncFromCard(await action());
    } catch (err) {
      if (err instanceof ApiRequestError) {
        reportWriteError(err, 'Could not save change.');
        if (err.status === 409) {
          syncFromCard(await getScorecard(matchId));
        }
      } else {
        setError('Could not save change.');
      }
    } finally {
      setWorking(false);
    }
  }

  function closeMoreFlows(): void {
    dispatch({ type: 'CLOSE_MORE_FLOWS' });
  }

  /**
   * Called from More's onDismiss after the sheet has fully closed — present the
   * follow-up sheet so the hand-off is More slide-down → next slide-up.
   * Defer one frame so gorhom can finish unmounting More before the next present.
   */
  function handleMoreSelect(action: MoreOptionsAction): void {
    setSheetOpen('more', false);
    // Gorhom needs a beat after onDismiss before another modal present() sticks.
    const presentNext = (): void => {
      if (action === 'CHANGE_TARGET' && !canChangeTarget) {
        sheetRefs.changeTargetBlocked.current?.present();
        return;
      }
      if (action === 'END_INNINGS') {
        endInningsPromptDismissedRef.current = false;
        sheetRefs.endInnings.current?.present();
        return;
      }
      if (action === 'SHORT_RUN') {
        sheetRefs.shortRun.current?.present();
        return;
      }
      if (action === 'PENALTY') {
        sheetRefs.penalty.current?.present();
        return;
      }
      if (action === 'CHANGE_TARGET') {
        sheetRefs.changeTarget.current?.present();
        return;
      }
      if (action === 'CHANGE_OVERS') {
        sheetRefs.changeOvers.current?.present();
      }
    };
    setTimeout(presentNext, 50);
  }

  const inningsTransitionPending = useMemo(
    () => isInningsTransitionPending(match, card),
    [match, card],
  );

  // After Cancel, keep dialog dismissed while the end condition still holds.
  // If the scorer undoes out of the end condition, clear the dismiss so the
  // dialog can auto-prompt again when the innings next becomes closable.
  useEffect(() => {
    if (!inningsTransitionPending) {
      endInningsPromptDismissedRef.current = false;
    }
  }, [inningsTransitionPending]);

  const showEndInningsConfirm = state.sheets.endInnings;
  useEffect(() => {
    if (
      inningsTransitionPending &&
      !showEndInningsConfirm &&
      !working &&
      !endInningsPromptDismissedRef.current
    ) {
      sheetRefs.endInnings.current?.present();
    }
  }, [inningsTransitionPending, showEndInningsConfirm, working]);

  const resultLine = useMemo(
    () => completedResultLine(match, card),
    [card?.result, card?.innings, match],
  );

  async function confirmEndInnings(): Promise<void> {
    const inningsId = inn?.inningsId;
    if (!matchId || !card || !inningsId) return;
    setSheetOpen('endInnings', false);
    closeMoreFlows();
    sheetRefs.endInnings.current?.dismiss();
    setWorking(true);
    setError(null);
    try {
      const updated = await endInnings(matchId, inningsId, { expectedVersion: card.version });
      const refreshedMatch = await getMatch(matchId);

      if (refreshedMatch.state === MatchState.Completed) {
        syncFromCard(updated, { promptBowlers: false });
        dispatch({ type: 'SET_MATCH', match: refreshedMatch });
        adapters.onMatchCompleted();
        return;
      }

      syncFromCard(updated, { promptBowlers: false });
      dispatch({ type: 'SET_MATCH', match: refreshedMatch });

      const live = updated.innings.at(-1);
      if (live && !live.closed && !live.currentStrikerId) {
        dispatch({ type: 'CLEAR_CREASE' });
      }
    } catch (err) {
      reportWriteError(err, 'Could not end the innings.');
      if (err instanceof ApiRequestError && err.status === 409) {
        const refreshed = await getScorecard(matchId);
        syncFromCard(refreshed);
        dispatch({ type: 'SET_MATCH', match: await getMatch(matchId) });
      }
    } finally {
      setWorking(false);
    }
  }

  function cancelEndInningsConfirm(): void {
    setSheetOpen('endInnings', false);
    endInningsPromptDismissedRef.current = true;
    closeMoreFlows();
  }

  async function applyMutation(
    action: () => Promise<ScorecardResponse>,
    opts: PromptOpts = {},
  ): Promise<ScorecardResponse | null> {
    if (!matchId || !card || !inn?.inningsId) return null;
    setWorking(true);
    setError(null);
    try {
      const updated = await action();
      syncFromCard(updated, opts);
      return updated;
    } catch (err) {
      reportWriteError(err, 'Could not update the scorecard.');
      if (err instanceof ApiRequestError && err.status === 409) {
        syncFromCard(await getScorecard(matchId), opts);
      }
      return null;
    } finally {
      setWorking(false);
    }
  }

  function markSaved(): void {
    setSaveStatus({ kind: 'idle' });
    adapters.onSaved?.();
  }

  async function applyScoringWrite(write: PendingScoringWrite): Promise<ScorecardResponse | null> {
    pendingWriteRef.current = write;
    setSaveStatus({ kind: 'saving', label: write.label });
    setWorking(true);
    setError(null);
    const snapshot = cardRef.current;
    const inningsId = snapshot?.innings.at(-1)?.inningsId;
    if (!matchId || !snapshot || !inningsId) {
      setSaveStatus({ kind: 'idle' });
      setWorking(false);
      return null;
    }
    const opts = write.kind === 'delivery' ? write.opts : {};
    try {
      const updated =
        write.kind === 'undo'
          ? await undoLastDelivery(matchId, inningsId, {
              expectedVersion: snapshot.version,
              ...(write.deliveryId ? { deliveryId: write.deliveryId } : {}),
            })
          : await recordDelivery(matchId, inningsId, {
              ...write.body,
              strikerId: write.strikerId,
              nonStrikerId: write.nonStrikerId,
              bowlerId: write.bowlerId,
              expectedVersion: snapshot.version,
            });
      syncFromCard(updated, opts);
      pendingWriteRef.current = null;
      markSaved();
      return updated;
    } catch (err) {
      if (err instanceof ApiRequestError && isScoringNotAllowedError(err)) {
        pendingWriteRef.current = null;
        setSaveStatus({ kind: 'idle' });
        reportWriteError(err, 'Could not update the scorecard.');
        return null;
      }
      if (err instanceof ApiRequestError && err.status === 409) {
        const refreshed = await getScorecard(matchId);
        syncFromCard(refreshed, opts);
        if (write.kind === 'undo') {
          const retry = undoConflictRetry(refreshed.innings.at(-1));
          pendingWriteRef.current = retry.write;
          setSaveStatus(retry.saveStatus);
          return null;
        }
      }
      setSaveStatus({ kind: 'failed', label: write.label, message: scoringWriteFailureMessage(err) });
      return null;
    } finally {
      setWorking(false);
    }
  }

  /**
   * Shared after a delivery write succeeds (first save or Retry).
   * Clips, wicket-sheet epoch, and over-boundary UI — same prompts either way.
   */
  function afterSuccessfulDeliverySave(
    body: DeliveryBody,
    updated: ScorecardResponse,
    meta: { completesOver: boolean; finishedBowlerId: string | null; fromRetry?: boolean },
  ): void {
    adapters.scheduleClipAfterDelivery?.(body, updated);
    dispatch({ type: 'BUMP_WICKET_EPOCH' });
    const live = updated.innings.at(-1);
    // Retry left the wicket sheet on Details — move to Next batter (first-try already does this via onConfirmWicket).
    if (meta.fromRetry && live && needIncomingBatter(live) && wicketSheetOpenRef.current) {
      openIncomingBatterFromWicketSheet();
    }
    if (adapters.onOverBoundaryAfterSave && meta.completesOver) {
      if (
        live &&
        !live.closed &&
        needsBowlerSelection(live, live.currentBowlerId) &&
        !needIncomingBatter(live)
      ) {
        adapters.onOverBoundaryAfterSave(meta.finishedBowlerId);
      }
    }
  }

  async function retryFailedWrite(): Promise<void> {
    const write = pendingWriteRef.current;
    if (!write) return;
    if (write.kind === 'undo') {
      // Conflict path already refreshed and retargeted deliveryId — never blind-undo.
      await applyScoringWrite(write);
      return;
    }
    const live = cardRef.current?.innings.at(-1);
    const freshWrite = withLiveCrease(write, live);
    const legalBalls = live?.legalBalls ?? 0;
    const meta = deliverySaveMeta(
      freshWrite.body,
      legalBalls,
      freshWrite.bowlerId,
      freshWrite.opts,
      holdsOverEnd,
    );
    const updated = await applyScoringWrite({ ...freshWrite, opts: meta.opts });
    if (updated) {
      afterSuccessfulDeliverySave(freshWrite.body, updated, { ...meta, fromRetry: true });
    }
  }

  function discardFailedWrite(): void {
    pendingWriteRef.current = null;
    setSaveStatus({ kind: 'idle' });
  }

  async function record(body: DeliveryBody, opts: PromptOpts = {}): Promise<ScorecardResponse | null> {
    const isPenalty = body.type === DeliveryType.PenaltyRuns;
    const isCatchDrop = body.type === DeliveryType.CatchDrop;
    if (needsIncomingBatter) {
      setError('Select the incoming batter before scoring.');
      return null;
    }
    if (!battersReady) {
      setError('Select both batters before scoring.');
      return null;
    }
    if (!isPenalty && !bowlerId) {
      setError('Select the bowler for this over before scoring.');
      openBowlerPicker();
      return null;
    }
    if (isCatchDrop && !body.fielderId) {
      setError('Select the fielder who dropped the catch.');
      return null;
    }
    if (!matchId || !card || !inn) return null;
    const inningsId = inn.inningsId;
    if (!inningsId) return null;

    const meta = deliverySaveMeta(body, inn.legalBalls, bowlerId, opts, holdsOverEnd);
    const updated = await applyScoringWrite({
      kind: 'delivery',
      label: deliverySaveLabel(body),
      body,
      strikerId,
      nonStrikerId,
      bowlerId,
      opts: meta.opts,
    });
    if (updated) {
      afterSuccessfulDeliverySave(body, updated, meta);
    }
    return updated;
  }

  function undo(): void {
    const live = cardRef.current?.innings.at(-1);
    if (!matchId || !live?.inningsId) return;
    void applyScoringWrite({
      kind: 'undo',
      label: 'Undo',
      deliveryId: lastTimelineDeliveryId(live),
    });
  }

  /** Next-over bowler only — the 6th ball was already saved. */
  async function setNextOverBowler(nextBowlerId: string, ui: PickDialogUi = {}): Promise<void> {
    if (!matchId || !inn?.inningsId || !card) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    const inningsId = inn.inningsId;
    ui.setConfirming?.(true);
    setWorking(true);
    setError(null);
    try {
      if (inn.closed || !needsBowlerSelection(inn, inn.currentBowlerId)) {
        ui.close?.();
        return;
      }
      const afterBowler = await setInningsParticipants(matchId, inningsId, {
        expectedVersion: card.version,
        bowlerId: nextBowlerId,
      });
      syncFromCard(afterBowler, { promptBowlers: false });
      dispatch({ type: 'BUMP_WICKET_EPOCH' });
      ui.close?.();
    } catch (err) {
      reportWriteError(err, 'Could not set the next bowler.');
      if (err instanceof ApiRequestError && err.status === 409) {
        syncFromCard(await getScorecard(matchId), { promptBowlers: false });
      }
      // Keep the next-bowler UI open — ball is already saved; never a half-updated over.
    } finally {
      ui.setConfirming?.(false);
      setWorking(false);
    }
  }

  async function recordWicket(result: WicketDismissalResult): Promise<WicketConfirmOutcome> {
    // Wicket already on the card (e.g. Retry while Details still open) — do not write again.
    if (needsIncomingBatter) {
      return 'need-incoming';
    }

    let updated: ScorecardResponse | null = null;

    if (result.flowType === WicketFlowType.Retired) {
      if (result.isRetiredHurt) {
        updated = await record({
          type: DeliveryType.RetiredHurt,
          dismissal: { type: DismissalType.RetiredOut, dismissedId: result.dismissedId },
        });
      } else {
        updated = await record({
          type: DeliveryType.RetiredOut,
          dismissal: { type: DismissalType.RetiredOut, dismissedId: result.dismissedId },
        });
      }
    } else if (result.flowType === WicketFlowType.Mankad) {
      updated = await record({
        type: DeliveryType.Mankad,
        dismissal: {
          type: DismissalType.RunOut,
          dismissedId: result.dismissedId,
          fielderId: bowlerId,
        },
      });
    } else if (isBowlerCreditedStrikerOutFlow(result.flowType)) {
      updated = await record({
        type: DeliveryType.Legal,
        runsBat: 0,
        dismissal: {
          type: result.dismissalType,
          dismissedId: result.dismissedId,
          fielderId: null,
        },
      });
    } else if (result.dismissalType === DismissalType.Stumped) {
      updated = await record({
        type: result.stumpedOffWide ? DeliveryType.Wide : DeliveryType.Legal,
        runsBat: 0,
        ...(result.stumpedOffWide ? { extraRuns: 1 } : {}),
        dismissal: {
          type: DismissalType.Stumped,
          dismissedId: result.dismissedId,
          fielderId: result.fielderId,
        },
      });
    } else if (result.dismissalType === DismissalType.RunOut) {
      updated = await record(buildRunOutDelivery(result));
    } else {
      updated = await record({
        type: DeliveryType.Legal,
        runsBat: result.runsBat,
        dismissal: {
          type: result.dismissalType,
          dismissedId: result.dismissedId,
          fielderId: result.fielderId,
        },
      });
    }

    if (!updated) {
      throw new Error('Could not record wicket.');
    }
    const live = updated.innings.at(-1);
    if (live && needIncomingBatter(live)) {
      return 'need-incoming';
    }
    return 'done';
  }

  async function confirmIncomingFromWicketSheet(userId: string): Promise<void> {
    const snapshot = cardRef.current;
    const liveInnings = snapshot?.innings.at(-1);
    const inningsId = liveInnings?.inningsId;
    if (!matchId || !snapshot || !inningsId || !liveInnings) {
      throw new Error('Match state is not ready.');
    }
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      throw new Error(SCORING_NOT_ALLOWED_MESSAGE);
    }
    const incomingSlot: IncomingCreaseSlot = !liveInnings.currentStrikerId
      ? 'striker'
      : 'nonStriker';
    const pick: BattingSlotPick = {
      kind: 'batsman',
      role: BatsmanPickerRole.Incoming,
      userId,
      incomingSlot,
    };
    incomingBatterSaveInFlightRef.current = true;
    try {
      dispatch({ type: 'APPLY_PICK', pick });
      if (incomingSlot === 'striker') {
        dispatch({ type: 'SET_CREASE', strikerId: userId });
      } else {
        dispatch({ type: 'SET_CREASE', nonStrikerId: userId });
      }
      // Await the write + apply fresh scorecard before the sheet closes so no
      // navigation decision runs on the post-wicket "one crease empty" state.
      const updated = await setInningsParticipants(
        matchId,
        inningsId,
        participantsBodyFromPick(pick, snapshot.version),
      );
      syncFromCard(updated, { promptBowlers: true });
      dispatch({ type: 'BUMP_WICKET_EPOCH' });
    } catch (err) {
      // Never keep an optimistic batter the server didn't save (cockpit + mobile).
      syncFromCard(await getScorecard(matchId), { promptBowlers: false });
      throw err;
    } finally {
      incomingBatterSaveInFlightRef.current = false;
    }
  }

  function changeTarget(target: number): void {
    if (!matchId || !card) return;
    closeMoreFlows();
    void applyAdminMutation(() =>
      setDlsTarget(matchId, {
        dlsTarget: target,
        originalTarget: card.originalTarget ?? card.effectiveTarget ?? target,
        expectedVersion: card.version,
      }),
    );
  }

  function changeOvers(oversAllotted: number): void {
    const inningsId = inn?.inningsId;
    if (!matchId || !card || !inningsId) return;
    closeMoreFlows();
    void applyAdminMutation(() =>
      setOversAllotted(matchId, {
        inningsId,
        oversAllotted,
        expectedVersion: card.version,
      }),
    );
  }

  function setShotPlacement(
    target: { deliveryId?: string; sequence: number },
    shotX: number | null,
    shotY: number | null,
  ): void {
    const inningsId = inn?.inningsId;
    if (!matchId || !card || !inningsId || working) return;
    void applyMutation(() =>
      setDeliveryShotPlacement(matchId, inningsId, {
        ...target,
        shotX,
        shotY,
        expectedVersion: card.version,
      }),
    );
  }

  const rainPaused = match?.state === MatchState.RainInterrupted;
  const keypadBusy = working || saveStatus.kind === 'failed' || rainPaused;
  const pendingBallLabel =
    (saveStatus.kind === 'saving' || saveStatus.kind === 'failed') && saveStatus.label !== 'Undo'
      ? saveStatus.label
      : null;

  return {
    matchId,
    match,
    card,
    /** Live (last) innings. */
    inn,
    loading,
    working,
    sessionBlocked: state.sessionBlocked,
    error,
    /** Inline error banner text — the scoring-not-allowed message shows as a dialog instead. */
    displayError: error && !isScoringNotAllowedMessage(error) ? error : null,
    saveStatus,
    strikerId,
    nonStrikerId,
    bowlerId,
    battingSlots: state.battingSlots,
    scorerRevokedOpen: state.scorerRevokedOpen,
    scorerRevokedReason: state.scorerRevokedReason,
    scoringBlockedOpen: state.scoringBlockedOpen,
    scoringBlockedMessage: state.scoringBlockedMessage,
    wicketPickerEpoch: state.wicketPickerEpoch,
    sheets: state.sheets,
    sheetRefs,
    anySheetOpen: Object.values(state.sheets).some(Boolean),

    nameOf,
    battingSquad,
    bowlingSquad,
    penaltyTeamOptions,
    totalOvers: resolveOversAllotment(
      inn?.oversAllotted,
      card?.innings[0]?.oversAllotted,
      match?.oversPerInnings,
    ),
    canCompleteScoringSetup,
    needsIncomingBatter,
    needsOpeningBatters,
    needsBowlerForNewOver,
    openersReady,
    inningsTransitionPending,
    completedResultLine: resultLine,
    scoringPrompt: scoringPrompt({
      rainPaused,
      resultLine,
      live: inn,
      inningsTransitionPending,
      needsBowlerForNewOver,
    }),
    rainPaused,
    /** Keypad off: rain, crease/bowler not set, or innings closed without a pending transition. */
    keypadNotReady: rainPaused || !openersReady || (Boolean(inn?.closed) && !inningsTransitionPending),
    keypadBusy,
    pendingBallLabel,
    pendingFailed: saveStatus.kind === 'failed' && pendingBallLabel != null,

    load,
    syncFromCard,
    getCard: (): ScorecardResponse | null => cardRef.current,
    showScoringBlocked,
    dismissScoringBlocked,
    dismissScorerRevoked,
    completeScoringSetup,
    startOver,
    setYoutubeUrl: (youtubeUrl: string | null): void => {
      dispatch({ type: 'SET_YOUTUBE_URL', youtubeUrl });
    },

    setSheetOpen,
    closeMoreFlows,
    handleMoreSelect,
    openWicketSheet,
    wicketSheetOpened,
    closeWicketSheetState,
    openIncomingBatterFromWicketSheet,
    openBatsmanPicker,
    openBatsmanPickerFromBatIcon,
    openBowlerPicker,
    beginRoutePicker,
    suppressBowlerPrompt,
    suppressIncomingBatterPrompt,
    selectBatterInline,
    applyBatsmanPick,
    selectBowlerInline,
    setNextOverBowler,

    recordRuns: (runs: number, isBoundary: boolean): void => {
      void record({ type: DeliveryType.Legal, runsBat: runs, isBoundary });
    },
    recordWide: (ranPortion: number): void => {
      void record({ type: DeliveryType.Wide, extraRuns: 1 + ranPortion });
    },
    recordNoBall: (selection: NoBallDeliverySelection): void => {
      void record(buildNoBallDelivery(selection));
    },
    recordBye: (extraRuns: number): void => {
      void record({ type: DeliveryType.Bye, extraRuns });
    },
    recordLegBye: (extraRuns: number): void => {
      void record({ type: DeliveryType.LegBye, extraRuns });
    },
    recordCatchDrop: (fielderId: string): void => {
      void record({ type: DeliveryType.CatchDrop, fielderId });
    },
    recordBonus: (extraRuns: number): void => {
      void record({ type: DeliveryType.PenaltyRuns, extraRuns });
    },
    recordPenalty: (teamId: string): void => {
      void record({
        type: DeliveryType.PenaltyRuns,
        extraRuns: STANDARD_MATCH_PENALTY_RUNS,
        penaltyBeneficiaryTeamId: teamId,
      });
    },
    recordShortRun: (runsRun: number, runsShort: number): void => {
      void record({ type: DeliveryType.Legal, runsBat: runsRun - runsShort, runsShort });
    },
    recordWicket,
    confirmIncomingFromWicketSheet,
    undo,
    retryFailedWrite,
    discardFailedWrite,
    confirmEndInnings,
    cancelEndInningsConfirm,
    changeTarget,
    changeOvers,
    setShotPlacement,
  };
}

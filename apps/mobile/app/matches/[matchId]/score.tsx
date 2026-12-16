import {
  formatMatchResultNote,
  replaceGenericHomeAwayInResultNote,
  resolveMatchWinnerDisplayName,
  MatchState,
  MatchSquadRole,
  InningsType,
  BatsmanPickerRole,
  DeliveryType,
  DismissalType,
  InningsCloseReason,
  MATCH_TYPE_LABELS,
  ScoringMode,
  scorecardHasBallByBall,
  STANDARD_MATCH_PENALTY_RUNS,
  WICKETS_FOR_ALL_OUT,
  WICKETS_FOR_SUPER_OVER_ALL_OUT,
  type MatchDetail,
  type RecordDeliveryRequest,
  type InningsScorecard,
  resolveOversAllotment,
  type ScorecardResponse,
  type ScorerRevokedReason,
  type SetInningsParticipantsRequest,
  type SquadPlayerView,
  type BatsmanPickerRole as BatsmanPickerRoleValue,
  DEFAULT_OVERLAY_THEME,
} from '@acc/types';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BonusRunsDialog,
  type BonusRunsDialogHandle,
} from '../../../src/components/scoring/BonusRunsDialog';
import {
  CatchDropFielderPicker,
  type CatchDropFielderPickerHandle,
} from '../../../src/components/scoring/CatchDropFielderPicker';
import { DroppedCatchCardSection } from '../../../src/components/scoring/DroppedCatchCardSection';
import {
  MoreOptionsModal,
  type MoreOptionsAction,
  type MoreOptionsModalHandle,
} from '../../../src/components/scoring/MoreOptionsModal';
import {
  PenaltyRunsDialog,
  type PenaltyRunsDialogHandle,
} from '../../../src/components/scoring/PenaltyRunsDialog';
import {
  ShortRunDialog,
  type ShortRunDialogHandle,
} from '../../../src/components/scoring/ShortRunDialog';
import {
  ChangeOversDialog,
  ChangeTargetBlockedDialog,
  ChangeTargetDialog,
  EndInningsConfirmDialog,
  ScoringNotAllowedDialog,
  type ScoringSheetHandle,
} from '../../../src/components/scoring/ScoringAdminDialogs';
import { ByesDialog, type ByesDialogHandle } from '../../../src/components/scoring/ByesDialog';
import {
  LegByesDialog,
  type LegByesDialogHandle,
} from '../../../src/components/scoring/LegByesDialog';
import {
  NoBallDialog,
  type NoBallDialogHandle,
  type NoBallSelection,
} from '../../../src/components/scoring/NoBallDialog';
import {
  WideBallDialog,
  type WideBallDialogHandle,
} from '../../../src/components/scoring/WideBallDialog';
import { LiveScoringHeader } from '../../../src/components/scoring/LiveScoringHeader';
import { LiveScoringKeypad } from '../../../src/components/scoring/LiveScoringKeypad';
import {
  ScoringSaveStatusBar,
  type ScoringSaveStatus,
} from '../../../src/components/scoring/ScoringSaveStatusBar';
import { LiveScoringPlayerCards } from '../../../src/components/scoring/LiveScoringPlayerCards';
import { canCorrectNonStriker } from '../../../src/components/scoring/canCorrectNonStriker';
import { LiveScoringScorecardTab } from '../../../src/components/scoring/LiveScoringScorecardTab';
import { ScoringCockpit } from '../../../src/components/scoring/cockpit/ScoringCockpit';
import {
  canCaptureBoundaryClips,
  findLatestAutoClipDeliveryId,
  isAutoClipWorthy,
  scheduleBoundaryClipCapture,
} from '../../../src/components/scoring/cockpit/boundary-clip-capture';
import { hasAscObsBridge } from '../../../src/lib/asc-broadcast-bridge';
import { CockpitLogoutHeaderButton } from '../../../src/components/scoring/cockpit/CockpitLogoutHeaderButton';
import { CockpitHeaderMenus } from '../../../src/components/scoring/cockpit/CockpitHeaderMenus';
import { ObsConnectionSettingsModal } from '../../../src/components/scoring/cockpit/ObsConnectionSettingsModal';
import { confirmDestructiveDeleteAlert } from '../../../src/lib/confirm-destructive-delete';
import {
  CockpitSettingsHeaderButton,
  CockpitSettingsModal,
} from '../../../src/components/scoring/cockpit/CockpitSettingsModal';
import {
  ConfirmNextBowlerDialog,
  EndOverConfirmDialog,
  upcomingOverNumber,
} from '../../../src/components/scoring/cockpit/EndOverFlowDialogs';
import { SelectBatsmanDialog } from '../../../src/components/scoring/cockpit/SelectBatsmanDialog';
import { ScorerRevokedDialog } from '../../../src/components/scoring/ScorerRevokedDialog';
import {
  WicketDismissalSheet,
  WicketFlowType,
  isBowlerCreditedStrikerOutFlow,
  type WicketDismissalResult,
  type WicketDismissalSheetHandle,
} from '../../../src/components/scoring/WicketDismissalSheet';
import type { RunOutExtraOption } from '../../../src/components/scoring/RunOutDetailsDialog';
import { Button } from '../../../src/components/ui/Button';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { SegmentedControl } from '../../../src/components/ui/SegmentedControl';
import { Text } from '../../../src/components/ui/Text';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import {
  ApiRequestError,
  endInnings,
  enterScoringSession,
  getMatch,
  getScorecard,
  isRequestTimeoutError,
  recordDelivery,
  setDeliveryShotPlacement,
  setDlsTarget,
  setInningsParticipants,
  setOversAllotted,
  startScoring,
  undoLastDelivery,
  resetMatchScoring,
} from '../../../src/lib/api';
import { isInningsTransitionPending } from '../../../src/lib/match-completion';
import {
  consumeScoringPickResult,
  setScoringPickResult,
  type IncomingCreaseSlot,
  type ScoringPickResult,
} from '../../../src/lib/scoring-pick-session';
import {
  beginExplicitPickerNavigation,
  clearPickerNavigationGuard,
  handlePickerDismissWithoutSelection,
  isPickerAutoPromptSuppressed,
} from '../../../src/lib/scoring-picker-navigation';
import { useAuth } from '../../../src/lib/auth-context';
import { useDesktopLayout } from '../../../src/lib/desktop-layout';
import { homeRouteForUser } from '../../../src/lib/home-route';
import { useMatchScorerRevokeListener } from '../../../src/lib/live-socket';
import {
  SCORING_WRITE_TIMEOUT_MESSAGE,
  deliverySaveLabel,
} from '../../../src/lib/scoring-save';

type ScoringViewTab = 'live' | 'scorecard';

type PendingScoringWrite =
  | {
      kind: 'delivery';
      label: string;
      body: Omit<RecordDeliveryRequest, 'expectedVersion'>;
      strikerId: string | null;
      nonStrikerId: string | null;
      bowlerId: string | null;
      opts: { promptBowlers?: boolean };
    }
  | { kind: 'undo'; label: string };

const SCORING_VIEW_TAB_OPTIONS = [
  { value: 'live' as const, label: 'Live' },
  { value: 'scorecard' as const, label: 'Scorecard' },
] as const;

function incomingBatterAutoPromptKey(live: InningsScorecard): string {
  return `${live.legalBalls}:${live.wickets}:${live.currentStrikerId ?? ''}:${live.currentNonStrikerId ?? ''}`;
}

/** Delivery types that consume a legal ball (count toward the over) — matches engine fold. */
function deliveryCountsAsLegalBall(
  body: Omit<RecordDeliveryRequest, 'expectedVersion'>,
): boolean {
  return (
    body.type === DeliveryType.Legal ||
    body.type === DeliveryType.Bye ||
    body.type === DeliveryType.LegBye
  );
}

function buildNoBallDelivery(
  selection: NoBallSelection,
): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  switch (selection.branch) {
    case 'OFF_BAT':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: selection.runsBat,
        ...(selection.runsBat === 4 || selection.runsBat === 6 ? { isBoundary: true } : {}),
      };
    case 'LEG_BYE':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: 0,
        noBallLegByeRuns: selection.legByeRuns,
      };
    case 'BYE':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: 0,
        noBallByeRuns: selection.byeRuns,
      };
  }
}

function buildRunOutDelivery(
  result: WicketDismissalResult,
): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  const runs = result.runsBat;
  const extra: RunOutExtraOption = result.runOutExtraType ?? 'NONE';
  const dismissal = {
    type: DismissalType.RunOut,
    dismissedId: result.dismissedId,
    fielderId: result.fielderId,
    fielder2Id: result.fielder2Id ?? null,
    batsmenCrossed: result.batsmenCrossed,
  };

  switch (extra) {
    case DeliveryType.Bye:
    case DeliveryType.LegBye:
      return { type: extra, runsBat: 0, extraRuns: runs, dismissal };
    case DeliveryType.Wide:
      return { type: DeliveryType.Wide, runsBat: 0, extraRuns: 1 + runs, dismissal };
    case DeliveryType.NoBall:
      return { type: DeliveryType.NoBall, runsBat: runs, extraRuns: 1, dismissal };
    default:
      return { type: DeliveryType.Legal, runsBat: runs, dismissal };
  }
}

function scoringWriteErrorMessage(err: ApiRequestError): string {
  if (err.status === 403) {
    return err.message || 'You are not authorized to score this match.';
  }
  return err.message;
}

const SCORING_NOT_ALLOWED_MESSAGE =
  'The match is not live; scoring is not allowed in its current state';

function isScoringNotAllowedError(err: ApiRequestError): boolean {
  return err.error.code === 'MATCH_NOT_LIVE' || err.message === SCORING_NOT_ALLOWED_MESSAGE;
}

function isScoringNotAllowedMessage(message: string): boolean {
  return message === SCORING_NOT_ALLOWED_MESSAGE;
}

function isMatchScoringAllowed(match: Pick<MatchDetail, 'state'> | null): boolean {
  return match?.state === 'LIVE' || match?.state === 'RAIN_INTERRUPTED';
}

type NameResolver = (id: string | null | undefined) => string;

interface BattingSlots {
  batsman1Id: string | null;
  batsman2Id: string | null;
}

/**
 * Keep UI row slots stable across strike rotations: clear leavers, then place any
 * at-crease player who is not already shown into a vacant slot (parity with reload).
 */
function syncBattingSlots(
  live: { currentStrikerId: string | null; currentNonStrikerId: string | null },
  match: MatchDetail | null,
  prev: BattingSlots,
): BattingSlots {
  const atCreaseIds = [live.currentStrikerId, live.currentNonStrikerId].filter(
    (id): id is string => Boolean(id),
  );
  const atCrease = new Set(atCreaseIds);

  let batsman1Id = prev.batsman1Id;
  let batsman2Id = prev.batsman2Id;

  if (batsman1Id && !atCrease.has(batsman1Id)) batsman1Id = null;
  if (batsman2Id && !atCrease.has(batsman2Id)) batsman2Id = null;

  if (!batsman1Id && !batsman2Id) {
    batsman1Id = match?.openingStrikerUserId ?? live.currentStrikerId;
    batsman2Id = match?.openingNonStrikerUserId ?? live.currentNonStrikerId;
    if (batsman1Id && !atCrease.has(batsman1Id)) batsman1Id = null;
    if (batsman2Id && !atCrease.has(batsman2Id)) batsman2Id = null;
  }

  const placed = new Set(
    [batsman1Id, batsman2Id].filter((id): id is string => Boolean(id)),
  );
  for (const id of atCreaseIds) {
    if (placed.has(id)) continue;
    if (!batsman1Id) {
      batsman1Id = id;
      placed.add(id);
    } else if (!batsman2Id) {
      batsman2Id = id;
      placed.add(id);
    }
  }

  return { batsman1Id, batsman2Id };
}

function applyBattingSlotPick(pick: ScoringPickResult, prev: BattingSlots): BattingSlots {
  if (pick.kind !== 'batsman') return prev;
  if (pick.role === BatsmanPickerRole.Striker) {
    return { ...prev, batsman1Id: pick.userId };
  }
  if (pick.role === BatsmanPickerRole.NonStriker) {
    return { ...prev, batsman2Id: pick.userId };
  }
  if (!prev.batsman1Id) return { ...prev, batsman1Id: pick.userId };
  if (!prev.batsman2Id) return { ...prev, batsman2Id: pick.userId };
  return pick.incomingSlot === 'striker'
    ? { ...prev, batsman1Id: pick.userId }
    : { ...prev, batsman2Id: pick.userId };
}

export default function LiveScoringScreen(): React.ReactElement {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, status: authStatus } = useAuth();
  const { isDesktop } = useDesktopLayout();
  const useCockpit = Platform.OS === 'web' && isDesktop;

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [card, setCard] = useState<ScorecardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [scorerRevokedOpen, setScorerRevokedOpen] = useState(false);
  const [scorerRevokedReason, setScorerRevokedReason] = useState<ScorerRevokedReason | undefined>(
    undefined,
  );
  const [scoringViewTab, setScoringViewTab] = useState<ScoringViewTab>('live');
  const [sessionBlocked, setSessionBlocked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<ScoringSaveStatus>({ kind: 'idle' });

  const [strikerId, setStrikerId] = useState<string | null>(null);
  const [nonStrikerId, setNonStrikerId] = useState<string | null>(null);
  const [battingSlots, setBattingSlots] = useState<BattingSlots>({
    batsman1Id: null,
    batsman2Id: null,
  });
  const [bowlerId, setBowlerId] = useState<string | null>(null);
  /** While the wicket sheet is open it owns the next-batter step — skip auto-prompt. */
  const wicketSheetOpenRef = useRef(false);
  const wicketSheetRef = useRef<WicketDismissalSheetHandle>(null);
  const [wicketSheetOpen, setWicketSheetOpen] = useState(false);
  /** Bumps so the wicket sheet refreshes preloaded fielder / incoming lists. */
  const [wicketPickerEpoch, setWicketPickerEpoch] = useState(0);

  function openWicketSheet(): void {
    wicketSheetOpenRef.current = true;
    setWicketSheetOpen(true);
    wicketSheetRef.current?.present();
  }

  function closeWicketSheetState(): void {
    wicketSheetOpenRef.current = false;
    setWicketSheetOpen(false);
    // Do NOT auto-open Select Batsman here. After a wicket the sheet owns the
    // next-batter step; abandoning it leaves the crease empty until the scorer
    // taps the bat icon. Prompting from cardRef is also racy — setCard has not
    // re-rendered yet, so the ref still looks like "needs incoming".
  }
  const bonusSheetRef = useRef<BonusRunsDialogHandle>(null);
  const [showBonus, setShowBonus] = useState(false);
  const legByesSheetRef = useRef<LegByesDialogHandle>(null);
  const [showLegByes, setShowLegByes] = useState(false);
  const byesSheetRef = useRef<ByesDialogHandle>(null);
  const [showByes, setShowByes] = useState(false);
  const wideSheetRef = useRef<WideBallDialogHandle>(null);
  const [showWide, setShowWide] = useState(false);
  const noBallSheetRef = useRef<NoBallDialogHandle>(null);
  const [showNoBall, setShowNoBall] = useState(false);
  const catchDropSheetRef = useRef<CatchDropFielderPickerHandle>(null);
  const [showCatchDrop, setShowCatchDrop] = useState(false);
  const moreSheetRef = useRef<MoreOptionsModalHandle>(null);
  const [showMore, setShowMore] = useState(false);
  const shortRunSheetRef = useRef<ShortRunDialogHandle>(null);
  const [showShortRun, setShowShortRun] = useState(false);
  const penaltySheetRef = useRef<PenaltyRunsDialogHandle>(null);
  const [showPenalty, setShowPenalty] = useState(false);
  const changeTargetSheetRef = useRef<ScoringSheetHandle>(null);
  const [showChangeTarget, setShowChangeTarget] = useState(false);
  const changeOversSheetRef = useRef<ScoringSheetHandle>(null);
  const [showChangeOvers, setShowChangeOvers] = useState(false);
  const changeTargetBlockedSheetRef = useRef<ScoringSheetHandle>(null);
  const [showChangeTargetBlocked, setShowChangeTargetBlocked] = useState(false);
  const endInningsSheetRef = useRef<ScoringSheetHandle>(null);
  const [showEndInningsConfirm, setShowEndInningsConfirm] = useState(false);
  const [showCockpitSettings, setShowCockpitSettings] = useState(false);
  const [showObsSettings, setShowObsSettings] = useState(false);
  const obsBridge = hasAscObsBridge() ? window.ascBroadcast?.obs : undefined;
  const [scoringBlockedOpen, setScoringBlockedOpen] = useState(false);
  const [scoringBlockedMessage, setScoringBlockedMessage] = useState(SCORING_NOT_ALLOWED_MESSAGE);
  /** Desktop end-of-over: hold 6th legal ball until Dialog 2 OK commits it. */
  const [endOverStep, setEndOverStep] = useState<'confirm' | 'bowler' | null>(null);
  const [endOverPending, setEndOverPending] = useState<{
    body: Omit<RecordDeliveryRequest, 'expectedVersion'>;
    strikerId: string | null;
    nonStrikerId: string | null;
    bowlerId: string | null;
    legalBalls: number;
  } | null>(null);
  const [endOverConfirming, setEndOverConfirming] = useState(false);
  /** Desktop/Electron: Select Batsman modal instead of full-page route. */
  const [batsmanDialog, setBatsmanDialog] = useState<{
    role: BatsmanPickerRoleValue;
    otherSlotUserId: string | null;
    incomingSlot: IncomingCreaseSlot | null;
  } | null>(null);
  const [batsmanDialogConfirming, setBatsmanDialogConfirming] = useState(false);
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

  const dismissScoringBlocked = useCallback(() => {
    setScoringBlockedOpen(false);
  }, []);

  const showScoringBlocked = useCallback((message: string = SCORING_NOT_ALLOWED_MESSAGE) => {
    setScoringBlockedMessage(message);
    setScoringBlockedOpen(true);
    setError(null);
  }, []);

  const reportWriteError = useCallback(
    (err: unknown, fallback: string): void => {
      if (err instanceof ApiRequestError && isScoringNotAllowedError(err)) {
        showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
        return;
      }
      if (err instanceof ApiRequestError) {
        setError(scoringWriteErrorMessage(err));
        return;
      }
      setError(fallback);
    },
    [showScoringBlocked],
  );

  const load = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    setSessionBlocked(null);
    try {
      await enterScoringSession(matchId);
      const [m, c] = await Promise.all([getMatch(matchId).catch(() => null), getScorecard(matchId)]);
      setMatch(m);
      setCard(c);
      const live = c.innings.at(-1);
      if (live) {
        const useMatchOpeners = live.sequence === 1;
        setStrikerId(live.currentStrikerId ?? (useMatchOpeners ? m?.openingStrikerUserId : null) ?? null);
        setNonStrikerId(
          live.currentNonStrikerId ?? (useMatchOpeners ? m?.openingNonStrikerUserId : null) ?? null,
        );
        setBattingSlots({
          batsman1Id:
            (useMatchOpeners ? m?.openingStrikerUserId : null) ?? live.currentStrikerId ?? null,
          batsman2Id:
            (useMatchOpeners ? m?.openingNonStrikerUserId : null) ?? live.currentNonStrikerId ?? null,
        });
        setBowlerId(live.currentBowlerId ?? (useMatchOpeners ? m?.openingBowlerUserId : null) ?? null);
      }
      setError(null);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 403) {
        setSessionBlocked(err.message);
        setMatch(null);
        setCard(null);
      } else {
        setError(err instanceof ApiRequestError ? err.message : 'Could not load match.');
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    // Wait for a settled authenticated session — never call protected APIs while
    // loading/unauthenticated (avoids forceSessionLogout during Electron login gate).
    if (authStatus !== 'authenticated') {
      return;
    }
    void load();
  }, [load, authStatus]);

  const handleScorerRevoked = useCallback((reason?: ScorerRevokedReason) => {
    setScorerRevokedReason(reason);
    setScorerRevokedOpen(true);
  }, []);

  const dismissScorerRevoked = useCallback(() => {
    setScorerRevokedOpen(false);
    setScorerRevokedReason(undefined);
    router.replace(homeRouteForUser(user));
  }, [router, user]);

  /** Deep-linked score has no history. Electron → Match-ID entry; browser → role home. */
  const goToRoleHome = useCallback(() => {
    if (
      hasAscObsBridge() &&
      typeof window.ascBroadcast?.returnToBroadcastHome === 'function'
    ) {
      window.ascBroadcast.returnToBroadcastHome();
      return;
    }
    router.replace(homeRouteForUser(user));
  }, [router, user]);

  const handleStartOver = useCallback(() => {
    if (!matchId || !card) return;
    const expectedVersion = card.version;
    confirmDestructiveDeleteAlert({
      title: 'Start over?',
      message:
        'This permanently deletes every ball and innings for this match and clears the toss. ' +
        'The match returns to Playing 11 Locked and the toss must be recorded again.',
      onConfirm: async () => {
        try {
          await resetMatchScoring(matchId, { expectedVersion });
          setStrikerId(null);
          setNonStrikerId(null);
          setBattingSlots({ batsman1Id: null, batsman2Id: null });
          setBowlerId(null);
          await load();
        } catch (err) {
          reportWriteError(err, 'Could not start over.');
          throw err;
        }
      },
    });
  }, [card, load, matchId, reportWriteError]);

  useEffect(() => {
    if (!obsBridge) return;
    return obsBridge.onOpenSettings(() => setShowObsSettings(true));
  }, [obsBridge]);

  useMatchScorerRevokeListener(matchId, user?.id, handleScorerRevoked);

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
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Could not open the first innings.',
      );
    } finally {
      setWorking(false);
    }
  }

  /** One crease vacant after a wicket — scorer must name the incoming batter. */
  function needIncomingBatter(live: NonNullable<typeof inn>): boolean {
    if (live.closed) return false;
    const wicketCap =
      live.inningsType === InningsType.SuperOver
        ? WICKETS_FOR_SUPER_OVER_ALL_OUT
        : WICKETS_FOR_ALL_OUT;
    if (live.wickets >= wicketCap) return false;
    const hasStriker = Boolean(live.currentStrikerId);
    const hasNonStriker = Boolean(live.currentNonStrikerId);
    if (hasStriker === hasNonStriker) return false;
    return live.legalBalls > 0 || live.wickets > 0;
  }

  function isInningsAllOut(live: NonNullable<typeof inn>): boolean {
    return live.closed && live.closeReason === InningsCloseReason.AllOut;
  }

  function openBatsmanPicker(
    role: 'striker' | 'nonStriker' | 'incoming',
    liveInnings: NonNullable<typeof inn> | null = inn,
  ): void {
    if (!matchId || !liveInnings?.inningsId || pendingBatsmanPickerRef.current) return;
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

    // Desktop cockpit (incl. Electron): modal over score — same idea as ConfirmNextBowlerDialog.
    if (useCockpit) {
      batsmanAutoPromptSuppressedKeyRef.current = null;
      setBatsmanDialog((current) =>
        current ?? {
          role: pickerRole,
          otherSlotUserId: otherSlotUserId ?? null,
          incomingSlot,
        },
      );
      return;
    }

    beginExplicitPickerNavigation(
      pendingBatsmanPickerRef,
      batsmanAutoPromptSuppressedKeyRef,
      skipNextFocusLoadRef,
    );
    router.push({
      pathname: '/matches/[matchId]/select-batsman',
      params: {
        matchId,
        inningsId: liveInnings.inningsId,
        role: pickerRole,
        ...(otherSlotUserId ? { otherSlotUserId } : {}),
        ...(incomingSlot ? { incomingSlot } : {}),
      },
    });
  }

  function openBatsmanPickerFromBatIcon(): void {
    if (inn && needIncomingBatter(inn)) {
      openBatsmanPicker('incoming', inn);
      return;
    }
    openBatsmanPicker('striker');
  }

  /** True at an over boundary when the upcoming over still has no bowler assigned. */
  function needsBowlerSelection(
    live: NonNullable<typeof inn>,
    bowlerIdForOver: string | null | undefined = live.currentBowlerId,
  ): boolean {
    if (live.closed) return false;
    const atOverBoundary = live.legalBalls > 0 && live.legalBalls % 6 === 0;
    if (!atOverBoundary) return false;
    return !bowlerIdForOver;
  }

  function promptBowlerIfNeeded(live: NonNullable<typeof inn>): void {
    if (!needsBowlerSelection(live, live.currentBowlerId)) return;
    if (isPickerAutoPromptSuppressed(bowlerAutoPromptSuppressedForBallsRef, live.legalBalls)) return;
    if (useCockpit) {
      openDesktopNextBowlerDialog(live);
      return;
    }
    openBowlerPicker(live);
  }

  /** Desktop recovery / end-over: Dialog 2 without navigating to the full-page picker. */
  function openDesktopNextBowlerDialog(
    liveInnings: NonNullable<typeof inn> | null = inn,
  ): void {
    if (!matchId || !liveInnings?.inningsId) return;
    if (endOverStep != null) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    bowlerAutoPromptSuppressedForBallsRef.current = null;
    setEndOverPending(null);
    setEndOverStep('bowler');
  }

  function clearEndOverFlow(opts: { suppressBowlerAutoPrompt?: boolean } = {}): void {
    if (opts.suppressBowlerAutoPrompt && inn) {
      bowlerAutoPromptSuppressedForBallsRef.current = inn.legalBalls;
    }
    setEndOverStep(null);
    setEndOverPending(null);
    setEndOverConfirming(false);
  }

  function openBowlerPicker(liveInnings: NonNullable<typeof inn> | null = inn): void {
    if (!matchId || !liveInnings?.inningsId || pendingBowlerRef.current) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    if (useCockpit && needsBowlerSelection(liveInnings, bowlerId ?? liveInnings.currentBowlerId)) {
      openDesktopNextBowlerDialog(liveInnings);
      return;
    }
    beginExplicitPickerNavigation(
      pendingBowlerRef,
      bowlerAutoPromptSuppressedForBallsRef,
      skipNextFocusLoadRef,
    );
    router.push({
      pathname: '/matches/[matchId]/select-bowler',
      params: {
        matchId,
        inningsId: liveInnings.inningsId,
        ...(bowlerId ? { selectedBowlerId: bowlerId } : {}),
      },
    });
  }

  function syncFromCard(updated: ScorecardResponse, opts: { promptBowlers?: boolean } = {}): void {
    const { promptBowlers = true } = opts;
    // Keep the ref in sync immediately — callers (e.g. closeWicketSheetState)
    // may read it before the next render applies setCard.
    cardRef.current = updated;
    setCard(updated);
    const live = updated.innings.at(-1);
    if (!live) return;
    setStrikerId(live.currentStrikerId);
    setNonStrikerId(live.currentNonStrikerId);
    setBattingSlots((prev) => syncBattingSlots(live, match, prev));
    setBowlerId(live.currentBowlerId);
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

  function participantsBodyFromPick(
    pick: ScoringPickResult,
    expectedVersion: number,
  ): SetInningsParticipantsRequest {
    const body: SetInningsParticipantsRequest = { expectedVersion };
    if (pick.kind === 'bowler') {
      body.bowlerId = pick.userId;
    } else if (pick.incomingSlot === 'striker' || pick.role === BatsmanPickerRole.Striker) {
      body.strikerId = pick.userId;
    } else if (pick.incomingSlot === 'nonStriker' || pick.role === BatsmanPickerRole.NonStriker) {
      body.nonStrikerId = pick.userId;
    }
    return body;
  }

  /** Desktop Play Control — same setInningsParticipants write as the full-page batsman picker. */
  function selectBatterInline(role: 'striker' | 'nonStriker', userId: string): void {
    const pick: ScoringPickResult = {
      kind: 'batsman',
      role: role === 'striker' ? BatsmanPickerRole.Striker : BatsmanPickerRole.NonStriker,
      userId,
    };
    applyBatsmanPick(pick);
  }

  /** Desktop Select Batsman dialog — same write path as full-page picker / Play Control. */
  function applyBatsmanPick(pick: ScoringPickResult): void {
    const snapshot = card;
    const liveInnings = inn;
    const inningsId = liveInnings?.inningsId;
    if (!matchId || !snapshot || !inningsId) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    setBattingSlots((prev) => applyBattingSlotPick(pick, prev));
    if (pick.kind === 'batsman') {
      if (pick.incomingSlot === 'striker' || pick.role === BatsmanPickerRole.Striker) {
        setStrikerId(pick.userId);
      } else if (pick.incomingSlot === 'nonStriker' || pick.role === BatsmanPickerRole.NonStriker) {
        setNonStrikerId(pick.userId);
      } else if (!liveInnings?.currentStrikerId) {
        setStrikerId(pick.userId);
      } else if (!liveInnings?.currentNonStrikerId) {
        setNonStrikerId(pick.userId);
      }
    }
    void (async () => {
      setWorking(true);
      setBatsmanDialogConfirming(true);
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
        setBatsmanDialog(null);
      } catch (err) {
        if (err instanceof ApiRequestError) {
          if (isScoringNotAllowedError(err)) {
            showScoringBlocked(err.message || SCORING_NOT_ALLOWED_MESSAGE);
          } else {
            setError(scoringWriteErrorMessage(err));
          }
          if (err.status === 409) {
            syncFromCard(await getScorecard(matchId), { promptBowlers: false });
            setBatsmanDialog(null);
          }
        } else {
          setError('Could not save player selection.');
        }
      } finally {
        setWorking(false);
        setBatsmanDialogConfirming(false);
      }
    })();
  }

  /** Desktop Play Control — same setInningsParticipants write as the full-page bowler picker. */
  function selectBowlerInline(userId: string): void {
    const snapshot = card;
    const liveInnings = inn;
    const inningsId = liveInnings?.inningsId;
    if (!matchId || !snapshot || !inningsId) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    const pick: ScoringPickResult = { kind: 'bowler', userId };
    setBowlerId(userId);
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
            setBowlerId(liveInnings?.currentBowlerId ?? null);
          }
        } else {
          setError('Could not save player selection.');
          setBowlerId(liveInnings?.currentBowlerId ?? null);
        }
      } finally {
        setWorking(false);
      }
    })();
  }

  useFocusEffect(
    useCallback(() => {
      const pick = consumeScoringPickResult();
      const snapshot = cardRef.current;
      if (pick && matchId) {
        if (snapshot == null) {
          setScoringPickResult(pick);
          return;
        }

        const liveInnings = snapshot.innings.at(-1);
        const inningsId = liveInnings?.inningsId;
        if (!inningsId) {
          setScoringPickResult(pick);
          setError('Could not save player selection — innings not found.');
          return;
        }

        if (pick.kind === 'bowler') {
          setBowlerId(pick.userId);
          clearPickerNavigationGuard(pendingBowlerRef, bowlerAutoPromptSuppressedForBallsRef);
        } else {
          setBattingSlots((prev) => applyBattingSlotPick(pick, prev));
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
                setBowlerId(liveInnings?.currentBowlerId ?? null);
                if (liveInnings && needsBowlerSelection(liveInnings, liveInnings.currentBowlerId)) {
                  pendingBowlerRef.current = false;
                }
              }
            } else {
              setError('Could not save player selection.');
              if (pick.kind === 'bowler') {
                setBowlerId(liveInnings?.currentBowlerId ?? null);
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

  const nameOf = useMemo((): NameResolver => {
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
  const canChangeTarget = Boolean(
    card?.innings[0]?.closed && card.innings.length >= 2,
  );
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
  }, [
    battingTeamId,
    inn?.battingIsExternal,
    match?.externalPlayers,
    match?.squads,
  ]);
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
  }, [
    bowlingTeamId,
    inn?.bowlingIsExternal,
    match?.externalPlayers,
    match?.squads,
  ]);


  const battersReady = Boolean(strikerId && nonStrikerId);
  const needsIncomingBatter = Boolean(inn && needIncomingBatter(inn));
  const needsBowlerForNewOver = Boolean(
    inn && needsBowlerSelection(inn, bowlerId ?? inn.currentBowlerId) && battersReady,
  );
  const openersReady = battersReady && Boolean(bowlerId);
  const inningsAllOut = Boolean(inn && isInningsAllOut(inn));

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
    setShowMore(false);
    setShowShortRun(false);
    setShowPenalty(false);
    setShowChangeTarget(false);
    setShowChangeOvers(false);
    setShowChangeTargetBlocked(false);
  }

  /**
   * Called from More's onDismiss after the sheet has fully closed — present the
   * follow-up sheet so the hand-off is More slide-down → next slide-up.
   * Defer one frame so gorhom can finish unmounting More before the next present.
   */
  function handleMoreSelect(action: MoreOptionsAction): void {
    setShowMore(false);
    // Gorhom needs a beat after onDismiss before another modal present() sticks.
    const presentNext = (): void => {
      if (action === 'CHANGE_TARGET' && !canChangeTarget) {
        changeTargetBlockedSheetRef.current?.present();
        return;
      }
      if (action === 'END_INNINGS') {
        endInningsPromptDismissedRef.current = false;
        endInningsSheetRef.current?.present();
        return;
      }
      if (action === 'SHORT_RUN') {
        shortRunSheetRef.current?.present();
        return;
      }
      if (action === 'PENALTY') {
        penaltySheetRef.current?.present();
        return;
      }
      if (action === 'CHANGE_TARGET') {
        changeTargetSheetRef.current?.present();
        return;
      }
      if (action === 'CHANGE_OVERS') {
        changeOversSheetRef.current?.present();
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

  useEffect(() => {
    if (
      inningsTransitionPending &&
      !showEndInningsConfirm &&
      !working &&
      !endInningsPromptDismissedRef.current
    ) {
      endInningsSheetRef.current?.present();
    }
  }, [inningsTransitionPending, showEndInningsConfirm, working]);

  const completedResultLine = useMemo(() => {
    if (!card?.result.decided || !match) {
      if (match?.state === 'COMPLETED' && match.resultNote) {
        return replaceGenericHomeAwayInResultNote(
          match.resultNote,
          match.homeTeamName ?? 'Home',
          match.awayTeamName ?? match.externalOpponentName ?? 'Away',
        );
      }
      return null;
    }
    const winnerName =
      match.squads.find((s) => s.teamId === card.result.winningTeamId)?.teamName ??
      resolveMatchWinnerDisplayName(
        {
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          homeTeamName: match.homeTeamName,
          awayTeamName: match.awayTeamName,
          externalOpponentName: match.externalOpponentName,
        },
        card.result,
        card.innings,
      );
    return (
      formatMatchResultNote(winnerName, card.result) ??
      (match.resultNote
        ? replaceGenericHomeAwayInResultNote(
            match.resultNote,
            match.homeTeamName ?? 'Home',
            match.awayTeamName ?? match.externalOpponentName ?? 'Away',
          )
        : null)
    );
  }, [card?.result, card?.innings, match]);

  async function confirmEndInnings(): Promise<void> {
    const inningsId = inn?.inningsId;
    if (!matchId || !card || !inningsId) return;
    setShowEndInningsConfirm(false);
    closeMoreFlows();
    endInningsSheetRef.current?.dismiss();
    setWorking(true);
    setError(null);
    try {
      const updated = await endInnings(matchId, inningsId, { expectedVersion: card.version });
      const refreshedMatch = await getMatch(matchId);

      // Final contest decided → leave live scoring (plain Chrome).
      // ASC Broadcast stays on the cockpit so Full Match Highlight can build + play.
      if (refreshedMatch.state === MatchState.Completed) {
        syncFromCard(updated, { promptBowlers: false });
        setMatch(refreshedMatch);
        if (!hasAscObsBridge()) {
          router.replace(`/matches/${matchId}/scorecard`);
        }
        return;
      }

      syncFromCard(updated, { promptBowlers: false });
      setMatch(refreshedMatch);

      const live = updated.innings.at(-1);
      if (live && !live.closed && !live.currentStrikerId) {
        setStrikerId(null);
        setNonStrikerId(null);
        setBowlerId(null);
        setBattingSlots({ batsman1Id: null, batsman2Id: null });
      }
    } catch (err) {
      reportWriteError(err, 'Could not end the innings.');
      if (err instanceof ApiRequestError && err.status === 409) {
        const refreshed = await getScorecard(matchId);
        syncFromCard(refreshed);
        setMatch(await getMatch(matchId));
      }
    } finally {
      setWorking(false);
    }
  }

  function cancelEndInningsConfirm(): void {
    setShowEndInningsConfirm(false);
    endInningsPromptDismissedRef.current = true;
    closeMoreFlows();
  }
  const teamsLabel =
    match?.homeTeamName && (match?.awayTeamName || match?.externalOpponentName)
      ? `${match.homeTeamName} vs ${match.awayTeamName ?? match.externalOpponentName}`
      : (match?.homeTeamName ?? 'Match');
  const tournamentName = match?.tournamentName ?? null;
  const matchTypeLabel = match?.matchType ? MATCH_TYPE_LABELS[match.matchType] : '';

  async function applyMutation(
    action: () => Promise<ScorecardResponse>,
    opts: { promptBowlers?: boolean } = {},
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
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }

  function scheduleClipAfterDelivery(
    body: Omit<RecordDeliveryRequest, 'expectedVersion'>,
    updated: ScorecardResponse,
  ): void {
    if (!matchId) return;
    const inningsId = updated.innings.at(-1)?.inningsId;
    if (!inningsId) return;
    if (
      !scorecardHasBallByBall(updated) ||
      !isAutoClipWorthy(body) ||
      !canCaptureBoundaryClips()
    ) {
      return;
    }
    const deliveryId = findLatestAutoClipDeliveryId(updated);
    if (!deliveryId) return;
    scheduleBoundaryClipCapture({
      matchId,
      match,
      card: updated,
      inningsId,
      deliveryId,
      getExpectedVersion: () => cardRef.current?.version ?? updated.version,
      onAttached: (attached) => {
        const current = cardRef.current;
        if (!current || attached.version >= current.version) {
          syncFromCard(attached, { promptBowlers: false });
        }
      },
    });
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
          ? await undoLastDelivery(matchId, inningsId, { expectedVersion: snapshot.version })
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
        syncFromCard(await getScorecard(matchId), opts);
      }
      const message = isRequestTimeoutError(err)
        ? SCORING_WRITE_TIMEOUT_MESSAGE
        : err instanceof ApiRequestError
          ? scoringWriteErrorMessage(err)
          : 'Could not update the scorecard.';
      setSaveStatus({ kind: 'failed', label: write.label, message });
      return null;
    } finally {
      setWorking(false);
    }
  }

  async function retryFailedWrite(): Promise<void> {
    const write = pendingWriteRef.current;
    if (!write) return;
    const updated = await applyScoringWrite(write);
    if (updated && write.kind === 'delivery') {
      scheduleClipAfterDelivery(write.body, updated);
    }
  }

  function discardFailedWrite(): void {
    pendingWriteRef.current = null;
    setSaveStatus({ kind: 'idle' });
  }

  async function record(
    body: Omit<RecordDeliveryRequest, 'expectedVersion'>,
    opts: { promptBowlers?: boolean } = {},
  ): Promise<ScorecardResponse | null> {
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

    // Desktop: 6th legal ball only opens end-over Dialog 1 — do not commit yet.
    if (
      useCockpit &&
      !isPenalty &&
      deliveryCountsAsLegalBall(body) &&
      inn.legalBalls % 6 === 5 &&
      endOverStep == null
    ) {
      if (!isMatchScoringAllowed(match)) {
        showScoringBlocked();
        return null;
      }
      setError(null);
      setEndOverPending({
        body,
        strikerId,
        nonStrikerId,
        bowlerId,
        legalBalls: inn.legalBalls,
      });
      setEndOverStep('confirm');
      return null;
    }

    const updated = await applyScoringWrite({
      kind: 'delivery',
      label: deliverySaveLabel(body),
      body,
      strikerId,
      nonStrikerId,
      bowlerId,
      opts: isPenalty ? { promptBowlers: false, ...opts } : opts,
    });
    if (updated) {
      scheduleClipAfterDelivery(body, updated);
      setWicketPickerEpoch((n) => n + 1);
    }
    return updated;
  }

  async function commitEndOverWithBowler(nextBowlerId: string): Promise<void> {
    if (!matchId || !inn?.inningsId || !card) return;
    if (!isMatchScoringAllowed(match)) {
      showScoringBlocked();
      return;
    }
    const inningsId = inn.inningsId;
    setEndOverConfirming(true);
    setWorking(true);
    setError(null);
    try {
      let version = card.version;
      let liveAfterBall = inn;
      const pending = endOverPending;
      if (pending) {
        const afterBall = await recordDelivery(matchId, inningsId, {
          ...pending.body,
          strikerId: pending.strikerId,
          nonStrikerId: pending.nonStrikerId,
          bowlerId: pending.bowlerId,
          expectedVersion: version,
        });
        version = afterBall.version;
        syncFromCard(afterBall, { promptBowlers: false });
        liveAfterBall = afterBall.innings.at(-1) ?? inn;

        if (
          scorecardHasBallByBall(afterBall) &&
          isAutoClipWorthy(pending.body) &&
          canCaptureBoundaryClips()
        ) {
          const deliveryId = findLatestAutoClipDeliveryId(afterBall);
          if (deliveryId) {
            scheduleBoundaryClipCapture({
              matchId,
              match,
              card: afterBall,
              inningsId,
              deliveryId,
              getExpectedVersion: () => cardRef.current?.version ?? afterBall.version,
              onAttached: (attached) => {
                const current = cardRef.current;
                if (!current || attached.version >= current.version) {
                  syncFromCard(attached, { promptBowlers: false });
                }
              },
            });
          }
        }
      }
      // Innings may have closed on the 6th ball — no next-over bowler to assign.
      if (liveAfterBall.closed || !needsBowlerSelection(liveAfterBall, liveAfterBall.currentBowlerId)) {
        clearEndOverFlow();
        return;
      }
      const afterBowler = await setInningsParticipants(matchId, inningsId, {
        expectedVersion: version,
        bowlerId: nextBowlerId,
      });
      syncFromCard(afterBowler, { promptBowlers: false });
      setWicketPickerEpoch((n) => n + 1);
      clearEndOverFlow();
    } catch (err) {
      reportWriteError(err, 'Could not end the over.');
      if (err instanceof ApiRequestError && err.status === 409) {
        syncFromCard(await getScorecard(matchId), { promptBowlers: false });
        clearEndOverFlow();
      }
    } finally {
      setEndOverConfirming(false);
      setWorking(false);
    }
  }

  async function recordWicket(
    result: WicketDismissalResult,
  ): Promise<'need-incoming' | 'done'> {
    const promoteSurvivorToStriker =
      result.batsmenCrossed &&
      result.dismissalType === DismissalType.Caught &&
      result.dismissedId === strikerId &&
      nonStrikerId;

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

      if (promoteSurvivorToStriker && matchId && inn?.inningsId) {
        const version = cardRef.current?.version;
        if (version != null) {
          updated = await applyMutation(() =>
            setInningsParticipants(matchId, inn.inningsId!, {
              strikerId: nonStrikerId,
              expectedVersion: version,
            }),
          );
        }
      }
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
    const pick: ScoringPickResult = {
      kind: 'batsman',
      role: BatsmanPickerRole.Incoming,
      userId,
      incomingSlot,
    };
    incomingBatterSaveInFlightRef.current = true;
    try {
      setBattingSlots((prev) => applyBattingSlotPick(pick, prev));
      if (incomingSlot === 'striker') {
        setStrikerId(userId);
      } else {
        setNonStrikerId(userId);
      }
      // Await the write + apply fresh scorecard before the sheet closes so no
      // navigation decision runs on the post-wicket "one crease empty" state.
      const updated = await setInningsParticipants(
        matchId,
        inningsId,
        participantsBodyFromPick(pick, snapshot.version),
      );
      syncFromCard(updated, { promptBowlers: true });
      setWicketPickerEpoch((value) => value + 1);
    } finally {
      incomingBatterSaveInFlightRef.current = false;
    }
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      </SafeAreaView>
    );
  }

  if (sessionBlocked) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 justify-center gap-4 px-4">
          <View className="rounded-control border border-outline-variant bg-surface-container-lowest p-4">
            <Text className="font-sans text-sm text-on-surface">{sessionBlocked}</Text>
          </View>
          <Button className="" label="Go Back" onPress={goToRoleHome} />
        </View>
      </SafeAreaView>
    );
  }

  if (match?.scoringMode === ScoringMode.ScorecardOnly) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader compact showProfileMenu={false} onBack={goToRoleHome} />
        <View className="flex-1 justify-center gap-4 px-4">
          <View className="rounded-control border border-outline-variant bg-surface-container-lowest p-4">
            <Text className="font-sans text-sm text-on-surface">
              This match is scorecard-only. Use the Admin scorecard entry form — live scoring is
              not available.
            </Text>
          </View>
          <Button
            className=""
            label="Open scorecard entry"
            onPress={() =>
              router.replace(
                `/matches/${matchId}/scorecard-only-entry?tournamentId=${encodeURIComponent(
                  match.tournamentId,
                )}`,
              )
            }
          />
          <Button
            className=""
            variant="secondary"
            label="View scorecard"
            onPress={() => router.replace(`/matches/${matchId}/scorecard`)}
          />
        </View>
      </SafeAreaView>
    );
  }

  const batsman1Card = inn?.batters.find((b) => b.playerId === battingSlots.batsman1Id);
  const batsman2Card = inn?.batters.find((b) => b.playerId === battingSlots.batsman2Id);
  const bowlerCard = inn?.bowlers.find((b) => b.playerId === bowlerId);
  const nonStrikerCard = inn?.batters.find((b) => b.playerId === nonStrikerId);
  const canChangeNonStriker = canCorrectNonStriker(nonStrikerId, nonStrikerCard);
  const rainPaused = match?.state === MatchState.RainInterrupted;
  const keypadNotReady =
    rainPaused ||
    endOverStep != null ||
    !openersReady ||
    (Boolean(inn?.closed) && !inningsTransitionPending);
  const keypadBusy = working || saveStatus.kind === 'failed' || rainPaused;
  const pendingBallLabel =
    (saveStatus.kind === 'saving' || saveStatus.kind === 'failed') && saveStatus.label !== 'Undo'
      ? saveStatus.label
      : null;
  const pendingFailed = saveStatus.kind === 'failed' && pendingBallLabel != null;

  const inningsLabels = card?.display.innings.find(
    (row) => inn?.inningsId != null && row.inningsId === inn.inningsId,
  );
  const battingTeamName =
    inningsLabels?.battingTeamName ?? match?.homeTeamName ?? 'Batting';
  const bowlingTeamName =
    inningsLabels?.bowlingTeamName ??
    match?.awayTeamName ??
    match?.externalOpponentName ??
    'Bowling';

  const cockpitPrompt = rainPaused
    ? '🌧️ Play stopped — Rain'
    : completedResultLine
      ? completedResultLine
      : !inn
        ? null
        : inn.inningsType === InningsType.SuperOver && !openersReady && !inn.closed
          ? 'Super Over — select batters and bowler (2 wickets ends the innings)'
          : inn.inningsType === InningsType.Normal &&
              inn.sequence === 1 &&
              !openersReady &&
              !inn.closed
            ? 'Select opening batters and bowler to start scoring'
            : inn.inningsType === InningsType.Normal &&
                inn.sequence > 1 &&
                !openersReady &&
                !inn.closed
              ? 'Select opening batters and bowler for the chase'
              : needsIncomingBatter
                ? 'Select incoming batter'
                : inningsAllOut
                  ? `All out (${WICKETS_FOR_ALL_OUT} wickets)`
                  : needsBowlerForNewOver
                    ? 'Select next bowler'
                    : null;

  const dialogOpen =
    wicketSheetOpen ||
    showWide ||
    showNoBall ||
    showLegByes ||
    showByes ||
    showBonus ||
    showMore ||
    showCockpitSettings ||
    showCatchDrop ||
    showShortRun ||
    showPenalty ||
    showChangeTarget ||
    showChangeOvers ||
    showChangeTargetBlocked ||
    showEndInningsConfirm ||
    endOverStep != null;

  const cockpitHeaderTrailing =
    useCockpit && match ? (
      <View className="flex-row items-center gap-1">
        {obsBridge ? (
          <CockpitHeaderMenus
            overlayTheme={match.overlayTheme ?? DEFAULT_OVERLAY_THEME}
            onStartOver={handleStartOver}
            onNewMatch={goToRoleHome}
            onOpenObsSettings={() => setShowObsSettings(true)}
          />
        ) : null}
        <CockpitSettingsHeaderButton onPress={() => setShowCockpitSettings(true)} />
        {obsBridge ? <CockpitLogoutHeaderButton /> : null}
      </View>
    ) : undefined;

  const scoringViewToggle =
    inn != null ? (
      <SegmentedControl
        options={SCORING_VIEW_TAB_OPTIONS}
        value={scoringViewTab}
        onChange={setScoringViewTab}
        accessibilityLabel="Live scoring view"
      />
    ) : undefined;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        compact
        showProfileMenu={false}
        onBack={goToRoleHome}
        trailing={cockpitHeaderTrailing ?? scoringViewToggle}
      />
      {useCockpit && match && matchId && (inn || hasAscObsBridge()) ? (
        <ScoringCockpit
          matchId={matchId}
          match={match}
          card={card}
          innings={inn}
          user={user}
          nameOf={nameOf}
          battingTeamName={battingTeamName}
          bowlingTeamName={bowlingTeamName}
          strikerId={strikerId}
          nonStrikerId={nonStrikerId}
          bowlerId={bowlerId}
          strikerCard={inn?.batters.find((b) => b.playerId === strikerId)}
          nonStrikerCard={nonStrikerCard}
          bowlerCard={inn?.bowlers.find((b) => b.playerId === bowlerId)}
          battingXi={battingSquad}
          bowlingXi={bowlingSquad}
          keypadDisabled={keypadNotReady || !inn}
          keypadBusy={keypadBusy}
          keyboardEnabled={!keypadNotReady && !keypadBusy && !dialogOpen && Boolean(inn)}
          error={error && !isScoringNotAllowedMessage(error) ? error : null}
          saveStatus={saveStatus}
          onRetrySave={() => {
            void retryFailedWrite();
          }}
          onDiscardSave={discardFailedWrite}
          pendingLabel={pendingBallLabel}
          pendingFailed={pendingFailed}
          prompt={cockpitPrompt}
          resultLine={completedResultLine}
          onRuns={(runs, isBoundary) => {
            void record({ type: DeliveryType.Legal, runsBat: runs, isBoundary });
          }}
          onWide={(ranPortion) => {
            void record({ type: DeliveryType.Wide, extraRuns: 1 + ranPortion });
          }}
          onNoBall={(runsBat) => {
            void record(buildNoBallDelivery({ branch: 'OFF_BAT', runsBat }));
          }}
          onBye={(extraRuns) => {
            void record({ type: DeliveryType.Bye, extraRuns });
          }}
          onLegBye={(extraRuns) => {
            void record({ type: DeliveryType.LegBye, extraRuns });
          }}
          onWicket={openWicketSheet}
          onOpenCatchDrop={() => catchDropSheetRef.current?.present()}
          onOpenBonus={() => bonusSheetRef.current?.present()}
          onOpenMore={
            rainPaused ? () => undefined : () => moreSheetRef.current?.present()
          }
          onPenalty={() => handleMoreSelect('PENALTY')}
          onUndo={() => {
            if (!matchId || !cardRef.current?.innings.at(-1)?.inningsId) return;
            void applyScoringWrite({ kind: 'undo', label: 'Undo' });
          }}
          onSelectStriker={(userId) => selectBatterInline('striker', userId)}
          onSelectNonStriker={(userId) => selectBatterInline('nonStriker', userId)}
          onSelectBowler={(userId) => selectBowlerInline(userId)}
          working={keypadBusy}
          onSetShotPlacement={(target, shotX, shotY) => {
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
          }}
          onTossRecorded={() => load()}
        />
      ) : (
      <View className="min-h-0 flex-1">
        {!inn ? (
          <View className="flex-1 justify-center gap-4 px-4">
            {error ? (
              <View className="rounded-control bg-primary-50 px-3 py-2">
                <Text className="font-sans text-xs text-primary">{error}</Text>
              </View>
            ) : null}
            <View className="rounded-control border border-outline-variant bg-surface p-4">
              <Text className="font-sans text-sm text-on-surface">
                {canCompleteScoringSetup
                  ? 'The match is live but the first innings has not been opened yet. Complete setup to begin scoring.'
                  : 'Complete match setup (toss and first innings) from your dashboard before scoring.'}
              </Text>
            </View>
            {canCompleteScoringSetup ? (
              <Button
                className=""
                disabled={working}
                label={working ? 'Opening innings…' : 'Complete match setup'}
                onPress={() => void completeScoringSetup()}
              />
            ) : (
              <Button className="" label="Go Back" onPress={goToRoleHome} />
            )}
          </View>
        ) : (
          <View className="min-h-0 flex-1">
            <ScrollView
              className="min-h-0 flex-1"
              contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {error && !isScoringNotAllowedMessage(error) ? (
                <View className="rounded-control bg-primary-50 px-3 py-2">
                  <Text className="font-sans text-xs text-primary">{error}</Text>
                </View>
              ) : null}

              {rainPaused ? (
                <View
                  className="rounded-control px-3 py-2.5"
                  style={{ backgroundColor: '#E3ECFD', borderWidth: 1, borderColor: '#B8CCF5' }}
                >
                  <Text
                    className="font-sans-semibold text-sm"
                    style={{ color: '#2F5FD0' }}
                  >
                    🌧️ Play stopped — Rain
                  </Text>
                </View>
              ) : null}

              <LiveScoringHeader
                compact
                tournamentName={tournamentName}
                teamsLabel={teamsLabel}
                matchTypeLabel={matchTypeLabel}
                resultLine={completedResultLine}
                matchState={match?.state ?? 'LIVE'}
                innings={inn}
                totalOvers={
                  resolveOversAllotment(
                    inn.oversAllotted,
                    card?.innings[0]?.oversAllotted,
                    match?.oversPerInnings,
                  )
                }
                originalTarget={
                  card?.originalTarget ??
                  (card?.innings[0] != null ? card.innings[0].runs + 1 : null)
                }
                showRunStats={openersReady}
              />

              {scoringViewTab === 'live' ? (
                <>
              <LiveScoringPlayerCards
                compact
                batsman1Id={battingSlots.batsman1Id}
                batsman2Id={battingSlots.batsman2Id}
                onStrikePlayerId={inn.currentStrikerId}
                bowlerId={bowlerId}
                batsman1Card={batsman1Card}
                batsman2Card={batsman2Card}
                bowlerCard={bowlerCard}
                inningsBowlers={inn.bowlers}
                needsIncomingBatter={needsIncomingBatter}
                needsBowlerPick={needsBowlerForNewOver}
                nameOf={nameOf}
                onOpenBatsmanPicker={
                  rainPaused ? () => undefined : openBatsmanPickerFromBatIcon
                }
                onPickBatsman1={
                  rainPaused ? () => undefined : () => openBatsmanPicker('striker')
                }
                onPickBatsman2={
                  rainPaused ? () => undefined : () => openBatsmanPicker('nonStriker')
                }
                nonStrikerPlayerId={nonStrikerId}
                canChangeNonStriker={canChangeNonStriker && !rainPaused}
                onPickBowler={rainPaused ? () => undefined : () => openBowlerPicker()}
              />

              <DroppedCatchCardSection
                card={card}
                match={match}
                user={user}
                nameOf={nameOf}
                innings={inn}
              />

              {inn && inn.inningsType === InningsType.SuperOver && !openersReady && !inn.closed ? (
                <View className="rounded-control border border-primary bg-primary-container px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-primary-container">
                    Super Over — select batters and bowler (2 wickets ends the innings)
                  </Text>
                </View>
              ) : null}

              {inn &&
              inn.inningsType === InningsType.Normal &&
              inn.sequence === 1 &&
              !openersReady &&
              !inn.closed ? (
                <View className="rounded-control border border-primary bg-primary-container px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-primary-container">
                    Select opening batters and bowler to start scoring
                  </Text>
                </View>
              ) : null}

              {inn &&
              inn.inningsType === InningsType.Normal &&
              inn.sequence > 1 &&
              !openersReady &&
              !inn.closed ? (
                <View className="rounded-control border border-primary bg-primary-container px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-primary-container">
                    Select opening batters and bowler for the chase
                  </Text>
                </View>
              ) : null}

              {needsIncomingBatter ? (
                <View className="rounded-control border border-primary bg-primary-container px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-primary-container">
                    Select incoming batter
                  </Text>
                </View>
              ) : null}

              {inningsAllOut ? (
                <View className="rounded-control border border-outline-variant bg-surface-container-low px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-surface">
                    All out ({WICKETS_FOR_ALL_OUT} wickets)
                  </Text>
                </View>
              ) : null}

              {needsBowlerForNewOver ? (
                <View className="rounded-control border border-primary bg-primary-container px-3 py-1.5">
                  <Text className="font-sans-semibold text-caption text-on-primary-container">
                    Select next bowler
                  </Text>
                </View>
              ) : null}
                </>
              ) : card ? (
                <LiveScoringScorecardTab card={card} match={match} />
              ) : (
                <View className="rounded-control border border-outline-variant bg-surface-container-low px-4 py-8">
                  <Text className="text-center font-sans text-sm text-on-surface-variant">
                    Scorecard unavailable
                  </Text>
                </View>
              )}
            </ScrollView>

            {scoringViewTab === 'live' ? (
              <View
                className="flex-shrink-0 gap-1.5 px-4"
                style={{
                  paddingTop: 8,
                  paddingBottom: Math.max(insets.bottom, 0) + 8,
                }}
              >
                <ScoringSaveStatusBar
                  status={saveStatus}
                  onRetry={() => {
                    void retryFailedWrite();
                  }}
                  onDiscard={discardFailedWrite}
                />
                <LiveScoringKeypad
                  compact
                  disabled={keypadNotReady}
                  busy={keypadBusy}
                  timeline={inn.timeline}
                  pendingLabel={pendingBallLabel}
                  pendingFailed={pendingFailed}
                  onRuns={(runs, isBoundary) =>
                    void record({ type: DeliveryType.Legal, runsBat: runs, isBoundary })
                  }
                  onWicket={openWicketSheet}
                  onWide={() => wideSheetRef.current?.present()}
                  onNoBall={() => noBallSheetRef.current?.present()}
                  onLegBye={() => legByesSheetRef.current?.present()}
                  onBye={() => byesSheetRef.current?.present()}
                  onBonus={() => bonusSheetRef.current?.present()}
                  onUndo={() => {
                    if (!matchId || !inn.inningsId) return;
                    void applyScoringWrite({ kind: 'undo', label: 'Undo' });
                  }}
                  onMore={
                    rainPaused ? () => undefined : () => moreSheetRef.current?.present()
                  }
                  onCatchDrop={
                    rainPaused
                      ? () => undefined
                      : () => catchDropSheetRef.current?.present()
                  }
                />
              </View>
            ) : (
              <View style={{ height: Math.max(insets.bottom, 0) + 8 }} />
            )}
          </View>
        )}
      </View>
      )}

      <CatchDropFielderPicker
        ref={catchDropSheetRef}
        matchId={matchId ?? ''}
        inningsId={inn?.inningsId ?? ''}
        bowlingSquad={bowlingSquad}
        pickerEpoch={wicketPickerEpoch}
        onOpen={() => setShowCatchDrop(true)}
        onCancel={() => setShowCatchDrop(false)}
        onConfirm={(fielderId) => {
          setShowCatchDrop(false);
          void record({
            type: DeliveryType.CatchDrop,
            fielderId,
          });
        }}
      />

      <WicketDismissalSheet
        ref={wicketSheetRef}
        matchId={matchId ?? ''}
        inningsId={inn?.inningsId ?? ''}
        freeHitActive={Boolean(inn?.freeHitNext)}
        strikerId={strikerId}
        nonStrikerId={nonStrikerId}
        bowlerId={bowlerId}
        battingSquad={battingSquad}
        bowlingSquad={bowlingSquad}
        nameOf={nameOf}
        pickerEpoch={wicketPickerEpoch}
        onOpen={() => {
          wicketSheetOpenRef.current = true;
          setWicketSheetOpen(true);
        }}
        onCancel={closeWicketSheetState}
        onConfirmWicket={(result) => recordWicket(result)}
        onConfirmIncoming={(userId) => confirmIncomingFromWicketSheet(userId)}
      />

      <ByesDialog
        ref={byesSheetRef}
        onOpen={() => setShowByes(true)}
        onCancel={() => setShowByes(false)}
        onSelect={(extraRuns) => {
          setShowByes(false);
          void record({ type: DeliveryType.Bye, extraRuns });
        }}
      />

      <WideBallDialog
        ref={wideSheetRef}
        onOpen={() => setShowWide(true)}
        onCancel={() => setShowWide(false)}
        onSelect={(ranPortion) => {
          setShowWide(false);
          void record({ type: DeliveryType.Wide, extraRuns: 1 + ranPortion });
        }}
      />

      <NoBallDialog
        ref={noBallSheetRef}
        onOpen={() => setShowNoBall(true)}
        onCancel={() => setShowNoBall(false)}
        onSelect={(selection) => {
          setShowNoBall(false);
          void record(buildNoBallDelivery(selection));
        }}
      />

      <LegByesDialog
        ref={legByesSheetRef}
        onOpen={() => setShowLegByes(true)}
        onCancel={() => setShowLegByes(false)}
        onSelect={(extraRuns) => {
          setShowLegByes(false);
          void record({ type: DeliveryType.LegBye, extraRuns });
        }}
      />

      <BonusRunsDialog
        ref={bonusSheetRef}
        onOpen={() => setShowBonus(true)}
        onCancel={() => setShowBonus(false)}
        onSelect={(extraRuns) => {
          setShowBonus(false);
          void record({ type: DeliveryType.PenaltyRuns, extraRuns });
        }}
      />

      <MoreOptionsModal
        ref={moreSheetRef}
        onOpen={() => setShowMore(true)}
        onCancel={() => setShowMore(false)}
        onSelect={handleMoreSelect}
      />

      {obsBridge ? (
        <ObsConnectionSettingsModal
          visible={showObsSettings}
          bridge={obsBridge}
          onClose={() => setShowObsSettings(false)}
        />
      ) : null}

      <CockpitSettingsModal
        visible={showCockpitSettings}
        matchId={matchId}
        youtubeUrl={match?.youtubeUrl ?? null}
        onClose={() => setShowCockpitSettings(false)}
        onYoutubeUrlSaved={(youtubeUrl) => {
          setMatch((prev) => (prev ? { ...prev, youtubeUrl } : prev));
        }}
      />

      <ChangeTargetBlockedDialog
        ref={changeTargetBlockedSheetRef}
        onOpen={() => setShowChangeTargetBlocked(true)}
        onClose={() => {
          setShowChangeTargetBlocked(false);
          closeMoreFlows();
        }}
      />

      <ScoringNotAllowedDialog
        visible={scoringBlockedOpen}
        message={scoringBlockedMessage}
        onClose={dismissScoringBlocked}
      />

      <EndInningsConfirmDialog
        ref={endInningsSheetRef}
        onOpen={() => setShowEndInningsConfirm(true)}
        onCancel={cancelEndInningsConfirm}
        onConfirm={() => {
          void confirmEndInnings();
        }}
      />

      <PenaltyRunsDialog
        ref={penaltySheetRef}
        teamOptions={penaltyTeamOptions}
        onOpen={() => setShowPenalty(true)}
        onCancel={closeMoreFlows}
        onConfirm={(teamId) => {
          closeMoreFlows();
          void record({
            type: DeliveryType.PenaltyRuns,
            extraRuns: STANDARD_MATCH_PENALTY_RUNS,
            penaltyBeneficiaryTeamId: teamId,
          });
        }}
      />

      <ShortRunDialog
        ref={shortRunSheetRef}
        onOpen={() => setShowShortRun(true)}
        onCancel={closeMoreFlows}
        onConfirm={({ runsRun, runsShort }) => {
          closeMoreFlows();
          void record({
            type: DeliveryType.Legal,
            runsBat: runsRun - runsShort,
            runsShort,
          });
        }}
      />

      <ChangeTargetDialog
        ref={changeTargetSheetRef}
        currentTarget={card?.effectiveTarget ?? inn?.target ?? null}
        onOpen={() => setShowChangeTarget(true)}
        onCancel={closeMoreFlows}
        onConfirm={(target) => {
          if (!matchId || !card) return;
          closeMoreFlows();
          void applyAdminMutation(() =>
            setDlsTarget(matchId, {
              dlsTarget: target,
              originalTarget: card.originalTarget ?? card.effectiveTarget ?? target,
              expectedVersion: card.version,
            }),
          );
        }}
      />

      <ChangeOversDialog
        ref={changeOversSheetRef}
        currentOvers={resolveOversAllotment(
          inn?.oversAllotted,
          card?.innings[0]?.oversAllotted,
          match?.oversPerInnings,
        )}
        legalBalls={inn?.legalBalls ?? 0}
        onOpen={() => setShowChangeOvers(true)}
        onCancel={closeMoreFlows}
        onConfirm={(oversAllotted) => {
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
        }}
      />

      <ScorerRevokedDialog
        visible={scorerRevokedOpen}
        reason={scorerRevokedReason}
        onDismiss={dismissScorerRevoked}
      />

      {useCockpit && matchId && inn?.inningsId ? (
        <>
          <EndOverConfirmDialog
            visible={endOverStep === 'confirm'}
            onNo={() => {
              clearEndOverFlow();
            }}
            onYes={() => {
              setEndOverStep('bowler');
            }}
          />
          <ConfirmNextBowlerDialog
            visible={endOverStep === 'bowler'}
            matchId={matchId}
            inningsId={inn.inningsId}
            upcomingOver={upcomingOverNumber(
              endOverPending?.legalBalls ?? inn.legalBalls,
            )}
            previousOverBowlerId={
              endOverPending?.bowlerId ?? inn.currentBowlerId ?? bowlerId
            }
            confirming={endOverConfirming}
            onCancel={() => {
              // Recovery (no pending ball): suppress auto-reopen. Pending 6th-ball
              // abandon needs no suppress — over is still incomplete.
              clearEndOverFlow({
                suppressBowlerAutoPrompt: endOverPending == null,
              });
            }}
            onConfirm={(nextBowlerId) => {
              void commitEndOverWithBowler(nextBowlerId);
            }}
          />
          <SelectBatsmanDialog
            visible={batsmanDialog != null}
            matchId={matchId}
            inningsId={inn.inningsId}
            role={batsmanDialog?.role ?? BatsmanPickerRole.Incoming}
            otherSlotUserId={batsmanDialog?.otherSlotUserId ?? null}
            incomingSlot={batsmanDialog?.incomingSlot ?? null}
            confirming={batsmanDialogConfirming}
            onCancel={() => {
              if (inn && needIncomingBatter(inn)) {
                batsmanAutoPromptSuppressedKeyRef.current = incomingBatterAutoPromptKey(inn);
              }
              setBatsmanDialog(null);
            }}
            onConfirm={(result) => {
              applyBatsmanPick({
                kind: 'batsman',
                role: result.role,
                userId: result.userId,
                ...(result.incomingSlot ? { incomingSlot: result.incomingSlot } : {}),
              });
            }}
          />
        </>
      ) : null}
    </SafeAreaView>
  );
}

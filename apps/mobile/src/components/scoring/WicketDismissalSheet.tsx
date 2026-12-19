import { Ionicons } from '@expo/vector-icons';
import {
  BATTING_HAND_LABELS,
  BatsmanPickerRole,
  BatsmanPickerStatus,
  DeliveryType,
  DismissalType,
  isBowlerCreditedStrikerOutFlow,
  WicketFlowType,
  type BattingStyle,
  type BatsmanPickerPlayerRow,
  type BatsmanPickerResponse,
  type FielderPickerPlayerRow,
  type FielderPickerResponse,
  type SquadPlayerView,
} from '@acc/types';
import { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type FlatListProps,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddExternalBatsmanDialog } from './AddExternalBatsmanDialog';
import { AddExternalBowlerDialog } from './AddExternalBowlerDialog';
import { PlayerSelectRow } from './PlayerSelectRow';
import {
  APP_BOTTOM_SHEET_HANDLE_HEIGHT,
  AppBottomSheet,
  WICKET_SHEET_SNAP_TIMING,
  type AppBottomSheetHandle,
} from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import {
  ApiRequestError,
  getBatsmanPicker,
  getFielderPicker,
  type RunOutExtraOption,
} from '@acc/api-client';
import type { WicketConfirmOutcome, WicketDismissalResult } from '@acc/scoring';
import { fonts } from '@acc/theme';
import { radius } from '../../theme/radius';
import { TYPE } from '../../theme/typography';

const SELECT_HOLD_MS = 120;
const FADE_OUT_MS = 100;
const FADE_IN_MS = 180;
const SNAP_STEP1 = 0;
const SNAP_LIST = 1;
/** Provisional step-1 sheet height until onLayout locks the measured value. */
const STEP1_SNAP_FALLBACK = 420;

export type { RunOutExtraOption } from '@acc/api-client';
export type { WicketConfirmOutcome, WicketDismissalResult } from '@acc/scoring';
export {
  BOWLER_CREDITED_STRIKER_OUT_FLOWS,
  isBowlerCreditedStrikerOutFlow,
  WicketFlowType,
} from '@acc/types';

export const WICKET_FLOW_TYPE_LABELS: Record<WicketFlowType, string> = {
  BOWLED: 'Bowled',
  CAUGHT: 'Caught',
  STUMPED: 'Stumped',
  LBW: 'LBW',
  RUN_OUT: 'Run Out',
  HIT_WICKET: 'Hit Wicket',
  RETIRED: 'Retired',
  MANKAD: 'Mankad',
};

/** 2-column How-out grid (left → right, top → bottom). */
export const WICKET_TYPE_GRID: readonly (readonly WicketFlowType[])[] = [
  [WicketFlowType.Bowled, WicketFlowType.Caught],
  [WicketFlowType.Lbw, WicketFlowType.RunOut],
  [WicketFlowType.Stumped, WicketFlowType.HitWicket],
  [WicketFlowType.Retired, WicketFlowType.Mankad],
] as const;

/** Cockpit modal: same order as the 2-column grid, four per row. */
const WICKET_TYPE_GRID_4COL: readonly (readonly WicketFlowType[])[] = [
  [WicketFlowType.Bowled, WicketFlowType.Caught, WicketFlowType.Lbw, WicketFlowType.RunOut],
  [WicketFlowType.Stumped, WicketFlowType.HitWicket, WicketFlowType.Retired, WicketFlowType.Mankad],
];
const GRID_4COL = 4;
const MODAL_LIST_MAX_HEIGHT = 680;
const MODAL_CARD_PAD_TOP = 16;
const MODAL_HEIGHT_MS = 200;

type SheetStep = 'type' | 'details' | 'next-batter';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const OPTION_BORDER = '#DCEBEE';
const COMPLETED_RUNS = [0, 1, 2, 3] as const;
const RUN_OUT_EXTRAS: readonly { value: RunOutExtraOption; label: string }[] = [
  { value: 'NONE', label: 'None' },
  { value: DeliveryType.Wide, label: 'Wide' },
  { value: DeliveryType.NoBall, label: 'No-ball' },
] as const;

export interface WicketDismissalSheetHandle {
  present: () => void;
  /** Open directly on the Next batter step (after a wicket when the sheet was closed). */
  presentIncoming: () => void;
  dismiss: () => void;
}

export interface WicketDismissalSheetProps {
  /** `modal` = centred dialog with a compact 4-column type grid (cockpit). Default `sheet`. */
  presentation?: 'sheet' | 'modal';
  matchId: string;
  inningsId: string;
  freeHitActive: boolean;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  battingSquad: SquadPlayerView[];
  bowlingSquad: SquadPlayerView[];
  nameOf: (id: string | null | undefined) => string;
  /**
   * Bump after each recorded delivery / wicket so preloaded fielder + incoming
   * batter lists stay fresh (no TanStack Query in this app — in-memory cache).
   */
  pickerEpoch?: number;
  /**
   * Crease already vacant after a saved wicket (incl. Retry) — Details Confirm
   * stays disabled so the same dismissal cannot be submitted twice.
   */
  wicketAlreadySaved?: boolean;
  /** Backdrop / swipe / ✕ — never records a wicket. */
  onCancel: () => void;
  /** Called when the sheet opens (for keypad/dialog gating). */
  onOpen?: () => void;
  /** Persist the wicket; return whether the sheet should prompt for the next batter. */
  onConfirmWicket: (result: WicketDismissalResult) => Promise<WicketConfirmOutcome>;
  /** Fill the vacant crease after a wicket. */
  onConfirmIncoming: (userId: string) => Promise<void>;
}

function flowToDismissalType(flow: WicketFlowType): DismissalType {
  switch (flow) {
    case WicketFlowType.Bowled:
      return DismissalType.Bowled;
    case WicketFlowType.Caught:
      return DismissalType.Caught;
    case WicketFlowType.Stumped:
      return DismissalType.Stumped;
    case WicketFlowType.Lbw:
      return DismissalType.Lbw;
    case WicketFlowType.RunOut:
    case WicketFlowType.Mankad:
      return DismissalType.RunOut;
    case WicketFlowType.HitWicket:
      return DismissalType.HitWicket;
    case WicketFlowType.Retired:
      return DismissalType.RetiredOut;
    default:
      return DismissalType.Bowled;
  }
}

function batsmanHandLabel(battingStyle: string | null): string {
  if (battingStyle === 'RHB' || battingStyle === 'LHB') {
    return BATTING_HAND_LABELS[battingStyle as BattingStyle];
  }
  return 'Batsman';
}

function batsmanSubtitle(row: BatsmanPickerPlayerRow): string {
  if (row.status === BatsmanPickerStatus.Out && row.dismissalText) return row.dismissalText;
  if (row.status === BatsmanPickerStatus.RetiredHurt && row.dismissalText) return row.dismissalText;
  if (row.status === BatsmanPickerStatus.AtCrease && row.runs !== null && row.balls !== null) {
    return `${batsmanHandLabel(row.battingStyle)} • ${row.runs} (${row.balls})`;
  }
  if (row.status === BatsmanPickerStatus.YetToBat) return 'Yet to bat';
  return batsmanHandLabel(row.battingStyle);
}

/**
 * Shared Button — tertiary (white) by default, primary (orange) when selected.
 * Flex/height via `style` so layout works in the bottom-sheet portal.
 */
function DismissalOptionButton({
  label,
  selected,
  onPress,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Cockpit 4-column grid: 36px tall, 14px label. */
  compact?: boolean;
}): ReactElement {
  return (
    <Button
      variant={selected ? 'primary' : 'tertiary'}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      className="flex-1"
      style={
        compact
          ? styles.optionButtonCompact
          : selected
            ? styles.optionButton
            : [styles.optionButton, styles.optionButtonIdle]
      }
    >
      <Text
        style={{
          zIndex: 1,
          fontFamily: fonts.rn.semibold,
          fontSize: compact ? 14 : 15,
          color: selected ? '#FFFFFF' : NAVY,
          textAlign: 'center',
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Button>
  );
}

/** BottomSheetFlatList needs a gorhom sheet parent; the modal uses a plain FlatList. */
function PickerFlatList<T>({
  modal,
  ...props
}: FlatListProps<T> & { modal: boolean }): ReactElement {
  return modal ? <FlatList {...props} /> : <BottomSheetFlatList {...props} />;
}

function ChipButton({
  label,
  selected,
  onPress,
  flex = true,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  flex?: boolean;
}): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        flex ? { flex: 1 } : undefined,
        selected ? styles.chipSelected : styles.chipDefault,
      ]}
    >
      <Text
        className="text-center font-sans-semibold"
        style={{ fontSize: 13, color: selected ? '#FFFFFF' : NAVY }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function SheetHeader({
  title,
  subtitle,
  onBack,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onClose: () => void;
}): ReactElement {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={CLOSE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.closeButton}
        >
          <Ionicons name="arrow-back" size={18} color={NAVY} />
        </Pressable>
      ) : null}
      <View style={styles.headerTitles}>
        <Text
          style={{
            fontFamily: 'Montserrat_700Bold',
            fontSize: 18,
            lineHeight: 24,
            color: NAVY,
            textAlign: 'left',
          }}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              marginTop: 2,
              fontFamily: 'Montserrat_400Regular',
              fontSize: 14,
              lineHeight: 18,
              color: '#5B6B7A',
              textAlign: 'left',
            }}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Pressable
        onPress={onClose}
        hitSlop={CLOSE_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={styles.closeButton}
      >
        <Ionicons name="close" size={18} color={NAVY} />
      </Pressable>
    </View>
  );
}

/** Multi-step wicket / dismissal bottom sheet (§12.1). */
export const WicketDismissalSheet = forwardRef<
  WicketDismissalSheetHandle,
  WicketDismissalSheetProps
>(function WicketDismissalSheet(
  {
    presentation = 'sheet',
    matchId,
    inningsId,
    freeHitActive,
    strikerId,
    nonStrikerId,
    bowlerId,
    bowlingSquad,
    nameOf,
    pickerEpoch = 0,
    wicketAlreadySaved = false,
    onCancel,
    onOpen,
    onConfirmWicket,
    onConfirmIncoming,
  },
  ref,
): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipCancelOnDismissRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step1SnapLockedRef = useRef(false);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const contentOpacity = useSharedValue(1);
  const contentFadeStyle = useAnimatedStyle(() => ({ opacity: contentOpacity.value }));

  const [step, setStep] = useState<SheetStep>('type');
  /** Selected dismissal on step 1 — kept when going ← back from step 2. */
  const [flowType, setFlowType] = useState<WicketFlowType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [step1Snap, setStep1Snap] = useState(STEP1_SNAP_FALLBACK);

  // Preloaded Caught / stumped / run-out fielders (kept across sheet open/close).
  const [fielderData, setFielderData] = useState<FielderPickerResponse | null>(null);
  const [fielderError, setFielderError] = useState<string | null>(null);
  const [fielderId, setFielderId] = useState<string | null>(null);
  const [fielder2Id, setFielder2Id] = useState<string | null>(null);
  const [showAddFielder, setShowAddFielder] = useState(false);

  // Run out / retired / stumped options
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [completedRuns, setCompletedRuns] = useState(0);
  const [runOutExtra, setRunOutExtra] = useState<RunOutExtraOption>('NONE');
  const [stumpedOffWide, setStumpedOffWide] = useState(false);
  const [retiredHurt, setRetiredHurt] = useState<boolean | null>(null);

  // Preloaded next-batter list (kept across sheet open/close).
  const [batsmanData, setBatsmanData] = useState<BatsmanPickerResponse | null>(null);
  const [batsmanError, setBatsmanError] = useState<string | null>(null);
  const [incomingId, setIncomingId] = useState<string | null>(null);
  const [showAddBatsman, setShowAddBatsman] = useState(false);

  const listSnap = Math.round(windowHeight * 0.85);
  const snapPoints = useMemo(
    () => [step1Snap, listSnap] as Array<string | number>,
    [listSnap, step1Snap],
  );

  const wicketKeeperId = useMemo(
    () => bowlingSquad.find((p) => p.isWicketKeeper)?.userId ?? null,
    [bowlingSquad],
  );

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current != null) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const resetSelection = useCallback(() => {
    clearAdvanceTimer();
    setStep('type');
    setFlowType(null);
    setSubmitting(false);
    setSubmitError(null);
    setFielderId(null);
    setFielder2Id(null);
    setShowAddFielder(false);
    setDismissedId(null);
    setCompletedRuns(0);
    setRunOutExtra('NONE');
    setStumpedOffWide(false);
    setRetiredHurt(null);
    setIncomingId(null);
    setShowAddBatsman(false);
    contentOpacity.value = 1;
  }, [clearAdvanceTimer, contentOpacity]);

  const handleDismissed = useCallback(() => {
    resetSelection();
    if (!skipCancelOnDismissRef.current) {
      onCancel();
    }
    skipCancelOnDismissRef.current = false;
  }, [onCancel, resetSelection]);

  const isModal = presentation === 'modal';
  const [modalVisible, setModalVisible] = useState(false);
  const surface = useMemo<AppBottomSheetHandle>(
    () =>
      isModal
        ? {
            present: () => setModalVisible(true),
            dismiss: () => {
              setModalVisible(false);
              handleDismissed();
            },
            // The modal sizes itself per step; there are no snap points.
            snapToIndex: (): void => undefined,
          }
        : {
            present: () => sheetRef.current?.present(),
            dismiss: () => sheetRef.current?.dismiss(),
            snapToIndex: (index: number) => sheetRef.current?.snapToIndex(index),
          },
    [handleDismissed, isModal],
  );

  const dismissSheet = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    surface.dismiss();
    onCancel();
  }, [onCancel, surface]);

  const loadFielders = useCallback(async () => {
    if (!matchId || !inningsId) return;
    try {
      const response = await getFielderPicker(matchId, inningsId, { excludeBowler: false });
      setFielderData(response);
      setFielderError(null);
    } catch (err) {
      setFielderError(err instanceof ApiRequestError ? err.message : 'Could not load fielders.');
    }
  }, [inningsId, matchId]);

  const loadIncomingBatters = useCallback(async () => {
    if (!matchId || !inningsId) return;
    try {
      const otherSlotUserId = strikerId ?? nonStrikerId;
      const response = await getBatsmanPicker(matchId, inningsId, {
        role: BatsmanPickerRole.Incoming,
        otherSlotUserId,
      });
      setBatsmanData(response);
      setBatsmanError(null);
    } catch (err) {
      setBatsmanError(err instanceof ApiRequestError ? err.message : 'Could not load batters.');
    }
  }, [inningsId, matchId, nonStrikerId, strikerId]);

  /** Preload (and refresh) while the scoring screen is up — no spinner in the sheet. */
  useEffect(() => {
    if (!matchId || !inningsId) return;
    void loadFielders();
    void loadIncomingBatters();
  }, [inningsId, loadFielders, loadIncomingBatters, matchId, pickerEpoch]);

  useImperativeHandle(
    ref,
    () => ({
      present: () => {
        skipCancelOnDismissRef.current = false;
        resetSelection();
        onOpen?.();
        surface.present();
        // Warm cache again in case the epoch didn't move.
        void loadFielders();
        void loadIncomingBatters();
      },
      presentIncoming: () => {
        skipCancelOnDismissRef.current = false;
        clearAdvanceTimer();
        setFlowType(null);
        setSubmitError(null);
        setSubmitting(false);
        setIncomingId(null);
        setShowAddBatsman(false);
        setStep('next-batter');
        contentOpacity.value = 1;
        onOpen?.();
        surface.present();
        surface.snapToIndex(SNAP_LIST);
        void loadIncomingBatters();
      },
      dismiss: () => {
        skipCancelOnDismissRef.current = true;
        surface.dismiss();
      },
    }),
    [
      clearAdvanceTimer,
      contentOpacity,
      loadFielders,
      loadIncomingBatters,
      onOpen,
      resetSelection,
      surface,
    ],
  );

  const runContentFade = useCallback(
    (toStep: SheetStep, snapIndex: number, afterSwap?: () => void) => {
      // Height animates immediately; content crossfades over the same window.
      surface.snapToIndex(snapIndex);
      contentOpacity.value = withTiming(0, {
        duration: FADE_OUT_MS,
        easing: Easing.out(Easing.cubic),
      });
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        setStep(toStep);
        afterSwap?.();
        contentOpacity.value = withTiming(1, {
          duration: FADE_IN_MS,
          easing: Easing.out(Easing.cubic),
        });
      }, FADE_OUT_MS);
    },
    [contentOpacity, surface],
  );

  function advanceToDetails(type: WicketFlowType): void {
    setSubmitError(null);
    setFielderId(null);
    setFielder2Id(null);
    setCompletedRuns(0);
    setRunOutExtra('NONE');
    setStumpedOffWide(false);
    setRetiredHurt(null);

    // Stumped with a match WK is compact; no-WK falls back to the 85% list.
    const isList =
      type === WicketFlowType.Caught ||
      type === WicketFlowType.RunOut ||
      (type === WicketFlowType.Stumped && !wicketKeeperId);

    switch (type) {
      case WicketFlowType.Bowled:
      case WicketFlowType.Lbw:
      case WicketFlowType.HitWicket:
        setDismissedId(strikerId);
        break;
      case WicketFlowType.Caught:
      case WicketFlowType.RunOut:
        setDismissedId(strikerId);
        break;
      case WicketFlowType.Stumped:
        setDismissedId(strikerId);
        setFielderId(wicketKeeperId);
        break;
      case WicketFlowType.Mankad:
        if (!nonStrikerId) return;
        setDismissedId(nonStrikerId);
        break;
      case WicketFlowType.Retired:
        setDismissedId(strikerId);
        break;
      default:
        break;
    }

    runContentFade('details', isList ? SNAP_LIST : SNAP_STEP1);
  }

  /** Highlight orange immediately, then transition after a short beat. */
  function pickFlowType(type: WicketFlowType): void {
    if (type === WicketFlowType.Mankad && !nonStrikerId) return;
    clearAdvanceTimer();
    setFlowType(type);
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      advanceToDetails(type);
    }, SELECT_HOLD_MS);
  }

  // Stumped: default WK from the preloaded list (no wait on a fetch).
  useEffect(() => {
    if (step !== 'details' || flowType !== WicketFlowType.Stumped) return;
    if (fielderId || !fielderData) return;
    if (wicketKeeperId && fielderData.players.some((p) => p.userId === wicketKeeperId)) {
      setFielderId(wicketKeeperId);
      return;
    }
    const first = fielderData.players.find(
      (p) => p.userId !== bowlerId && !p.isCurrentBowler,
    )?.userId;
    if (first) setFielderId(first);
  }, [bowlerId, fielderData, fielderId, flowType, step, wicketKeeperId]);

  function onStep1Layout(event: LayoutChangeEvent): void {
    if (step1SnapLockedRef.current) return;
    const contentH = Math.ceil(event.nativeEvent.layout.height);
    if (contentH < 100) return;
    step1SnapLockedRef.current = true;
    setStep1Snap(contentH + APP_BOTTOM_SHEET_HANDLE_HEIGHT);
  }

  function buildSummary(): string {
    const batter = nameOf(dismissedId);
    const bowler = nameOf(bowlerId);
    const fielder = nameOf(fielderId);
    switch (flowType) {
      case WicketFlowType.Bowled:
        return `${batter} b ${bowler}`;
      case WicketFlowType.Lbw:
        return `lbw b ${bowler}`;
      case WicketFlowType.HitWicket:
        return `hit wicket b ${bowler}`;
      case WicketFlowType.Caught:
        if (fielderId && bowlerId && fielderId === bowlerId) {
          return `c & b ${bowler}`;
        }
        return `c ${fielder} b ${bowler}`;
      case WicketFlowType.RunOut:
        return `${batter} run out (${fielder})`;
      case WicketFlowType.Stumped:
        return `st ${fielder} b ${bowler}`;
      case WicketFlowType.Retired:
        return retiredHurt ? `${batter} retired hurt` : `${batter} retired out`;
      case WicketFlowType.Mankad:
        return `${batter} run out (${bowler})`;
      default:
        return '';
    }
  }

  function canConfirmDetails(): boolean {
    if (!flowType || submitting || wicketAlreadySaved) return false;
    switch (flowType) {
      case WicketFlowType.Bowled:
      case WicketFlowType.Lbw:
      case WicketFlowType.HitWicket:
        return Boolean(strikerId);
      case WicketFlowType.Caught:
        return Boolean(strikerId && fielderId);
      case WicketFlowType.Stumped:
        return Boolean(strikerId && fielderId);
      case WicketFlowType.RunOut:
        return Boolean(dismissedId && fielderId);
      case WicketFlowType.Mankad:
        return Boolean(nonStrikerId);
      case WicketFlowType.Retired:
        return dismissedId != null && retiredHurt !== null;
      default:
        return false;
    }
  }

  async function handleConfirmWicket(): Promise<void> {
    if (!flowType || !canConfirmDetails()) return;
    const outId =
      flowType === WicketFlowType.Mankad
        ? nonStrikerId
        : flowType === WicketFlowType.RunOut || flowType === WicketFlowType.Retired
          ? dismissedId
          : strikerId;
    if (!outId) return;

    const result: WicketDismissalResult = {
      flowType,
      dismissalType: flowToDismissalType(flowType),
      dismissedId: outId,
      fielderId:
        flowType === WicketFlowType.Mankad
          ? bowlerId
          : flowType === WicketFlowType.Caught ||
              flowType === WicketFlowType.Stumped ||
              flowType === WicketFlowType.RunOut
            ? fielderId
            : null,
      fielder2Id: flowType === WicketFlowType.RunOut ? fielder2Id : null,
      runsBat: flowType === WicketFlowType.RunOut ? completedRuns : 0,
      batsmenCrossed: false,
      isRetiredHurt: flowType === WicketFlowType.Retired ? Boolean(retiredHurt) : false,
      stumpedOffWide: flowType === WicketFlowType.Stumped ? stumpedOffWide : undefined,
      runOutExtraType: flowType === WicketFlowType.RunOut ? runOutExtra : undefined,
    };

    setSubmitting(true);
    setSubmitError(null);
    try {
      const outcome = await onConfirmWicket(result);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      // Keep picker cache warm for the next wicket / incoming step.
      void loadFielders();
      void loadIncomingBatters();
      if (outcome === 'need-incoming') {
        setIncomingId(null);
        runContentFade('next-batter', SNAP_LIST);
      } else {
        dismissSheet();
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not record wicket.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmIncoming(): Promise<void> {
    if (!incomingId || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onConfirmIncoming(incomingId);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      dismissSheet();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not set next batter.');
    } finally {
      setSubmitting(false);
    }
  }

  const headerTitle =
    step === 'type'
      ? 'How was the batter out?'
      : step === 'next-batter'
        ? 'Next batter'
        : flowType
          ? WICKET_FLOW_TYPE_LABELS[flowType]
          : 'Wicket';

  const headerSubtitle =
    step === 'details' && flowType === WicketFlowType.Mankad
      ? `${nameOf(nonStrikerId)} out`
      : step === 'details' &&
          flowType != null &&
          !isBowlerCreditedStrikerOutFlow(flowType) &&
          flowType !== WicketFlowType.Retired
        ? `${nameOf(strikerId)} out`
        : undefined;

  const showAddFielderByName =
    fielderData?.bowlingSideIsExternal === true &&
    fielderData.externalPlayingXiConfirmed !== true;

  const showAddBatsmanByName = batsmanData?.battingSideIsExternal === true;

  function renderTypeStep(): ReactElement {
    const rows: readonly (readonly WicketFlowType[])[] = freeHitActive
      ? [[WicketFlowType.RunOut, WicketFlowType.Mankad]]
      : isModal
        ? WICKET_TYPE_GRID_4COL
        : WICKET_TYPE_GRID;
    return (
      <View style={styles.typeStep}>
        {freeHitActive ? (
          <Text
            style={{
              marginBottom: 12,
              fontFamily: 'Montserrat_400Regular',
              fontSize: 14,
              color: FIELD_ORANGE,
            }}
          >
            Free hit — only run out and mankad are allowed.
          </Text>
        ) : null}
        <View style={isModal ? styles.gridCompact : styles.grid}>
          {rows.map((row) => (
            <View key={row.join(',')} style={isModal ? styles.gridRowCompact : styles.gridRow}>
              {row.map((type) => (
                <DismissalOptionButton
                  key={type}
                  label={WICKET_FLOW_TYPE_LABELS[type]}
                  selected={flowType === type}
                  onPress={() => pickFlowType(type)}
                  compact={isModal}
                />
              ))}
              {/* Keep column widths when a row is short (free hit). */}
              {isModal
                ? Array.from({ length: GRID_4COL - row.length }, (_, i) => (
                    <View key={`pad-${i}`} style={styles.gridPad} />
                  ))
                : null}
            </View>
          ))}
        </View>
      </View>
    );
  }

  const allFielders = fielderData?.players ?? [];
  /** Stumped fallback list — fielding XI (exclude current bowler), same as before. */
  const fielderPlayers = useMemo(() => {
    if (flowType === WicketFlowType.Stumped) {
      return allFielders.filter((p) => p.userId !== bowlerId && !p.isCurrentBowler);
    }
    return allFielders;
  }, [allFielders, bowlerId, flowType]);

  const bowlerRow = allFielders.find((p) => p.isCurrentBowler || p.userId === bowlerId);
  const wkFromFielders =
    wicketKeeperId != null
      ? allFielders.find((p) => p.userId === wicketKeeperId)
      : undefined;
  const wkFromSquad =
    wicketKeeperId != null
      ? bowlingSquad.find((p) => p.userId === wicketKeeperId)
      : undefined;
  /** Prefer picker row (has photo); fall back to squad name when picker hasn't loaded. */
  const wkRow = wkFromFielders;
  const wkCard = wkFromFielders
    ? {
        userId: wkFromFielders.userId,
        firstName: wkFromFielders.firstName,
        lastName: wkFromFielders.lastName,
        profilePhotoUrl: wkFromFielders.profilePhotoUrl,
      }
    : wkFromSquad
      ? {
          userId: wkFromSquad.userId,
          firstName: wkFromSquad.firstName,
          lastName: wkFromSquad.lastName,
          profilePhotoUrl: null as string | null,
        }
      : null;

  /** Stumped with a match WK is compact; only the no-WK path uses the 85% list. */
  const needsListLayout =
    step === 'next-batter' ||
    (step === 'details' &&
      (flowType === WicketFlowType.Caught ||
        flowType === WicketFlowType.RunOut ||
        (flowType === WicketFlowType.Stumped && !wicketKeeperId)));

  // Modal height: fixed for list steps, measured for compact ones; tweened between steps.
  const modalListHeight = Math.min(Math.round(windowHeight * 0.8), MODAL_LIST_MAX_HEIGHT);
  const [modalCompactHeight, setModalCompactHeight] = useState(0);
  const modalHeight = useSharedValue(0);
  const modalHeightStyle = useAnimatedStyle(() =>
    modalHeight.value > 0 ? { height: modalHeight.value } : {},
  );
  useEffect(() => {
    if (!isModal) return;
    if (!modalVisible) {
      // Next open starts at its natural size instead of tweening from the last step.
      modalHeight.value = 0;
      setModalCompactHeight(0);
      return;
    }
    const target = needsListLayout
      ? modalListHeight
      : modalCompactHeight > 0
        ? modalCompactHeight + MODAL_CARD_PAD_TOP
        : 0;
    if (target === 0) return;
    modalHeight.value =
      modalHeight.value === 0
        ? target
        : withTiming(target, { duration: MODAL_HEIGHT_MS, easing: Easing.out(Easing.cubic) });
  }, [isModal, modalCompactHeight, modalHeight, modalListHeight, modalVisible, needsListLayout]);

  function shouldShowSummary(): boolean {
    if (step !== 'details' || !flowType) return false;
    if (isBowlerCreditedStrikerOutFlow(flowType) || flowType === WicketFlowType.Mankad) {
      return true;
    }
    if (
      flowType === WicketFlowType.Caught ||
      flowType === WicketFlowType.Stumped ||
      flowType === WicketFlowType.RunOut
    ) {
      return Boolean(fielderId);
    }
    if (flowType === WicketFlowType.Retired) {
      return dismissedId != null && retiredHurt !== null;
    }
    return false;
  }

  function renderCaughtQuickRow(): ReactElement | null {
    if (!bowlerRow && !wkRow) return null;
    return (
      <View style={styles.caughtQuickRow}>
        {bowlerRow ? (
          <DismissalOptionButton
            label="Caught & Bowled"
            selected={fielderId === bowlerRow.userId}
            onPress={() => setFielderId(bowlerRow.userId)}
          />
        ) : null}
        {wkRow ? (
          <DismissalOptionButton
            label="Caught by WK"
            selected={fielderId === wkRow.userId}
            onPress={() => setFielderId(wkRow.userId)}
          />
        ) : null}
      </View>
    );
  }

  function renderFielderError(): ReactElement | null {
    if (!fielderError || fielderPlayers.length > 0) return null;
    return (
      <View className="gap-2 px-5 py-2">
        <Text className="font-sans text-sm text-primary">{fielderError}</Text>
        <Pressable onPress={() => void loadFielders()} accessibilityRole="button">
          <Text className="font-sans-semibold text-sm text-primary">Retry</Text>
        </Pressable>
      </View>
    );
  }

  const renderFielderItem = useCallback(
    ({ item }: ListRenderItemInfo<FielderPickerPlayerRow>) => (
      <MemoFielderRow
        row={item}
        wicketKeeperId={wicketKeeperId}
        selected={fielderId === item.userId}
        onPress={setFielderId}
      />
    ),
    [fielderId, wicketKeeperId],
  );

  const renderBatsmanItem = useCallback(
    ({ item }: ListRenderItemInfo<BatsmanPickerPlayerRow>) => (
      <MemoBatsmanRow
        row={item}
        selected={incomingId === item.userId}
        onPress={(userId) => {
          if (item.selectable) setIncomingId(userId);
        }}
      />
    ),
    [incomingId],
  );

  function renderDetailsFixedControls(): ReactElement | null {
    if (!flowType) return null;

    if (flowType === WicketFlowType.Caught) {
      return (
        <View style={styles.fixedControls}>
          <Text style={styles.sectionLabel}>Caught by</Text>
          {renderCaughtQuickRow()}
        </View>
      );
    }

    if (flowType === WicketFlowType.RunOut) {
      return (
        <View style={styles.fixedControls}>
          <Text style={styles.sectionLabel}>Who is out?</Text>
          <View style={styles.chipRow}>
            {strikerId ? (
              <ChipButton
                label={`Striker ${nameOf(strikerId)}`}
                selected={dismissedId === strikerId}
                onPress={() => setDismissedId(strikerId)}
              />
            ) : null}
            {nonStrikerId ? (
              <ChipButton
                label={`Non-striker ${nameOf(nonStrikerId)}`}
                selected={dismissedId === nonStrikerId}
                onPress={() => setDismissedId(nonStrikerId)}
              />
            ) : null}
          </View>
          <Text style={styles.sectionLabel}>Runs completed before the run out</Text>
          <View style={styles.chipRow}>
            {COMPLETED_RUNS.map((runs) => (
              <ChipButton
                key={runs}
                label={String(runs)}
                selected={completedRuns === runs}
                onPress={() => setCompletedRuns(runs)}
              />
            ))}
          </View>
          <Text style={styles.sectionLabel}>Was it off a Wide / No-ball?</Text>
          <View style={styles.chipRow}>
            {RUN_OUT_EXTRAS.map((opt) => (
              <ChipButton
                key={opt.value}
                label={opt.label}
                selected={runOutExtra === opt.value}
                onPress={() => setRunOutExtra(opt.value)}
              />
            ))}
          </View>
          <Text style={styles.sectionLabel}>Fielder</Text>
        </View>
      );
    }

    if (flowType === WicketFlowType.Stumped) {
      // Compact path (match has a WK): wide toggle + locked keeper card.
      // List fallback (no WK) only renders the wide toggle here; the list heading
      // lives in renderListStepBody.
      if (!wicketKeeperId) {
        return (
          <View style={styles.fixedControls}>
            <Text style={styles.sectionLabel}>Was it a Wide?</Text>
            <View style={styles.chipRow}>
              <ChipButton
                label="No"
                selected={!stumpedOffWide}
                onPress={() => setStumpedOffWide(false)}
              />
              <ChipButton
                label="Yes"
                selected={stumpedOffWide}
                onPress={() => setStumpedOffWide(true)}
              />
            </View>
            <Text style={styles.sectionLabel}>Select wicketkeeper</Text>
          </View>
        );
      }
      return (
        <View style={styles.bodyPad}>
          <View className="gap-4">
            <View className="gap-2">
              <Text style={styles.sectionLabel}>Was it a Wide?</Text>
              <View style={styles.chipRow}>
                <ChipButton
                  label="No"
                  selected={!stumpedOffWide}
                  onPress={() => setStumpedOffWide(false)}
                />
                <ChipButton
                  label="Yes"
                  selected={stumpedOffWide}
                  onPress={() => setStumpedOffWide(true)}
                />
              </View>
            </View>
            <View className="gap-2">
              <Text style={styles.sectionLabel}>Stumped by</Text>
              {wkCard ? (
                <PlayerSelectRow
                  userId={wkCard.userId}
                  firstName={wkCard.firstName}
                  lastName={wkCard.lastName}
                  profilePhotoUrl={wkCard.profilePhotoUrl}
                  subtitle="Wicketkeeper"
                  selectable
                  selected
                  onPress={() => {
                    /* Keeper is locked — not deselectable. */
                  }}
                  chrome="border"
                />
              ) : null}
            </View>
          </View>
        </View>
      );
    }

    if (flowType === WicketFlowType.Retired) {
      return (
        <View style={styles.bodyPad}>
          <View className="gap-4">
            <View className="gap-2">
              <Text style={styles.sectionLabel}>Who is retiring?</Text>
              <View style={styles.chipRow}>
                {strikerId ? (
                  <ChipButton
                    label={`Striker ${nameOf(strikerId)}`}
                    selected={dismissedId === strikerId}
                    onPress={() => setDismissedId(strikerId)}
                  />
                ) : null}
                {nonStrikerId ? (
                  <ChipButton
                    label={`Non-striker ${nameOf(nonStrikerId)}`}
                    selected={dismissedId === nonStrikerId}
                    onPress={() => setDismissedId(nonStrikerId)}
                  />
                ) : null}
              </View>
            </View>
            <View className="gap-2">
              <Text style={styles.sectionLabel}>Type</Text>
              <View style={styles.chipRow}>
                <ChipButton
                  label="Retired Hurt"
                  selected={retiredHurt === true}
                  onPress={() => setRetiredHurt(true)}
                />
                <ChipButton
                  label="Retired Out"
                  selected={retiredHurt === false}
                  onPress={() => setRetiredHurt(false)}
                />
              </View>
              {retiredHurt === true ? (
                <Text className="font-sans text-xs text-on-surface-variant">
                  Not out — can bat again later. Doesn’t count as a ball.
                </Text>
              ) : retiredHurt === false ? (
                <Text className="font-sans text-xs text-on-surface-variant">
                  Counts as a dismissal. Doesn’t count as a ball.
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      );
    }

    if (flowType === WicketFlowType.Mankad) {
      return (
        <View style={styles.bodyPad}>
          <Text className="font-sans text-sm text-on-surface-variant">
            Non-striker {nameOf(nonStrikerId)} is out. The delivery doesn’t count as a ball; recorded
            as run out by the bowler (no wicket credited).
          </Text>
        </View>
      );
    }

    // Bowled / LBW / Hit Wicket — summary lives in the footer only.
    return <View style={{ height: 8 }} />;
  }

  function renderRunOutListFooter(): ReactElement {
    return (
      <View style={{ gap: 12, paddingTop: 12 }}>
        {showAddFielderByName ? (
          <Button
            variant="tertiary"
            label="Add Fielder by Name"
            onPress={() => setShowAddFielder(true)}
            className=""
          />
        ) : null}
        <Text style={styles.sectionLabel}>Assisted by (optional)</Text>
        <ChipButton
          label="None"
          selected={fielder2Id == null}
          onPress={() => setFielder2Id(null)}
          flex={false}
        />
        {fielderPlayers
          .filter((p) => p.userId !== fielderId)
          .map((row) => (
            <PlayerSelectRow
              key={row.userId}
              userId={row.userId}
              firstName={row.firstName}
              lastName={row.lastName}
              profilePhotoUrl={row.profilePhotoUrl}
              subtitle="Assisted by"
              selectable
              selected={fielder2Id === row.userId}
              onPress={setFielder2Id}
              chrome="border"
            />
          ))}
      </View>
    );
  }

  function renderListStepBody(): ReactElement {
    const listPad = { paddingHorizontal: 20, paddingBottom: 12, gap: 8 };

    if (step === 'next-batter') {
      return (
        <View style={styles.listStepBody}>
          <View style={styles.fixedControls}>
            <Text className="font-sans text-sm text-on-surface-variant">
              Select the next batter for the vacant crease.
            </Text>
          </View>
          {batsmanError && (batsmanData?.players.length ?? 0) === 0 ? (
            <View className="gap-2 px-5">
              <Text className="font-sans text-sm text-primary">{batsmanError}</Text>
              <Button label="Retry" onPress={() => void loadIncomingBatters()} className="" />
            </View>
          ) : (
            <PickerFlatList
              modal={isModal}
              data={batsmanData?.players ?? []}
              keyExtractor={(row: BatsmanPickerPlayerRow) => row.userId}
              style={styles.flexList}
              contentContainerStyle={listPad}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={8}
              windowSize={5}
              renderItem={renderBatsmanItem}
              ListFooterComponent={
                showAddBatsmanByName ? (
                  <Button
                    variant="tertiary"
                    label="Add Batter by Name"
                    onPress={() => setShowAddBatsman(true)}
                    className="mt-2"
                  />
                ) : null
              }
            />
          )}
        </View>
      );
    }

    return (
      <View style={styles.listStepBody}>
        {renderDetailsFixedControls()}
        {renderFielderError()}
        <PickerFlatList
          modal={isModal}
          data={fielderPlayers}
          keyExtractor={(row: FielderPickerPlayerRow) => row.userId}
          style={styles.flexList}
          contentContainerStyle={listPad}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={8}
          windowSize={5}
          ListEmptyComponent={
            fielderError ? null : (
              <Text className="py-3 text-center font-sans text-sm text-on-surface-variant">
                No fielders available.
              </Text>
            )
          }
          renderItem={renderFielderItem}
          ListFooterComponent={
            flowType === WicketFlowType.RunOut ? (
              renderRunOutListFooter()
            ) : showAddFielderByName ? (
              <Button
                variant="tertiary"
                label="Add Fielder by Name"
                onPress={() => setShowAddFielder(true)}
                className="mt-2"
              />
            ) : null
          }
        />
      </View>
    );
  }

  function renderInlineConfirm(): ReactElement {
    const summary = shouldShowSummary() ? buildSummary() : '';
    return (
      <View style={styles.inlineConfirm}>
        {summary ? (
          <Text style={styles.summaryLine} numberOfLines={2}>
            {summary}
          </Text>
        ) : null}
        {submitError ? (
          <Text className="mb-2 text-center font-sans text-sm text-primary">{submitError}</Text>
        ) : null}
        <Button
          label={submitting ? 'Saving…' : 'Confirm Wicket'}
          variant="destructive"
          onPress={() => void handleConfirmWicket()}
          disabled={!canConfirmDetails()}
          loading={submitting}
          className="w-full"
        />
      </View>
    );
  }

  function renderListFooter(): ReactElement {
    const summary = shouldShowSummary() ? buildSummary() : '';
    const isIncoming = step === 'next-batter';
    return (
      <View style={[styles.confirmFooter, { paddingBottom: 12 + insets.bottom }]}>
        {summary ? (
          <Text style={styles.summaryLine} numberOfLines={2}>
            {summary}
          </Text>
        ) : null}
        {submitError ? (
          <Text className="mb-2 text-center font-sans text-sm text-primary">{submitError}</Text>
        ) : null}
        <Button
          label={submitting ? 'Saving…' : isIncoming ? 'Confirm' : 'Confirm Wicket'}
          variant={isIncoming ? 'primary' : 'destructive'}
          onPress={() => {
            if (isIncoming) void handleConfirmIncoming();
            else void handleConfirmWicket();
          }}
          disabled={isIncoming ? !incomingId || submitting : !canConfirmDetails()}
          loading={submitting}
          className="w-full"
        />
      </View>
    );
  }

  const onHeaderBack =
    step === 'details' || step === 'next-batter'
      ? () => {
          clearAdvanceTimer();
          setSubmitError(null);
          // Keep flowType until the swap so needsListLayout stays true through the fade-out.
          runContentFade('type', SNAP_STEP1, () => {
            setFlowType(null);
            setIncomingId(null);
          });
        }
      : undefined;

  /**
   * Fixed snap points (step-1 measured once, list = 85%). Content crossfades;
   * list steps are a fixed column: header / BottomSheetFlatList / in-flow footer.
   */
  // Modal compact steps size to content; flex:1 would collapse in an auto-height card.
  const fill = isModal && !needsListLayout ? null : styles.sheetFill;
  const sheetBody = (
    <View style={fill}>
      <Animated.View style={[fill, contentFadeStyle]}>
        {needsListLayout ? (
          <View style={styles.listSheetRoot}>
            <SheetHeader
              title={headerTitle}
              subtitle={headerSubtitle}
              onBack={onHeaderBack}
              onClose={dismissSheet}
            />
            {renderListStepBody()}
            {renderListFooter()}
          </View>
        ) : (
          <View style={fill}>
            <View
              onLayout={
                isModal
                  ? (event) => setModalCompactHeight(Math.ceil(event.nativeEvent.layout.height))
                  : step === 'type'
                    ? onStep1Layout
                    : undefined
              }
            >
              <SheetHeader
                title={headerTitle}
                subtitle={headerSubtitle}
                onBack={onHeaderBack}
                onClose={dismissSheet}
              />
              {step === 'type' ? (
                renderTypeStep()
              ) : (
                <>
                  {renderDetailsFixedControls()}
                  {renderInlineConfirm()}
                </>
              )}
              <View style={{ height: Math.max(insets.bottom, 20) }} />
            </View>
          </View>
        )}
      </Animated.View>
    </View>
  );

  return (
    <>
      {isModal ? (
        <Modal
          visible={modalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => surface.dismiss()}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => surface.dismiss()}>
            <Animated.View style={[styles.modalCard, modalHeightStyle]}>
              <Pressable style={fill} onPress={(event) => event.stopPropagation()}>
                {sheetBody}
              </Pressable>
            </Animated.View>
          </Pressable>
        </Modal>
      ) : (
        <AppBottomSheet
          ref={sheetRef}
          wrapInBottomSheetView={false}
          hapticOnPresent
          snapPoints={snapPoints}
          index={SNAP_STEP1}
          animationConfigs={WICKET_SHEET_SNAP_TIMING}
          enableContentPanningGesture={!needsListLayout}
          onDismiss={handleDismissed}
        >
          {sheetBody}
        </AppBottomSheet>
      )}

      <AddExternalBowlerDialog
        visible={showAddFielder}
        matchId={matchId}
        inningsId={inningsId}
        onCancel={() => setShowAddFielder(false)}
        onAdded={() => {
          setShowAddFielder(false);
          void loadFielders();
        }}
      />

      <AddExternalBatsmanDialog
        visible={showAddBatsman}
        matchId={matchId}
        inningsId={inningsId}
        onCancel={() => setShowAddBatsman(false)}
        onAdded={() => {
          setShowAddBatsman(false);
          void loadIncomingBatters();
        }}
      />
    </>
  );
});

const MemoFielderRow = memo(function MemoFielderRow({
  row,
  wicketKeeperId,
  selected,
  onPress,
}: {
  row: FielderPickerPlayerRow;
  wicketKeeperId: string | null;
  selected: boolean;
  onPress: (userId: string) => void;
}): ReactElement {
  return (
    <PlayerSelectRow
      userId={row.userId}
      firstName={row.firstName}
      lastName={row.lastName}
      profilePhotoUrl={row.profilePhotoUrl}
      subtitle={
        row.isCurrentBowler
          ? 'Bowler'
          : row.userId === wicketKeeperId
            ? 'Wicketkeeper'
            : 'Fielder'
      }
      selectable
      selected={selected}
      onPress={onPress}
      chrome="border"
    />
  );
});

const MemoBatsmanRow = memo(function MemoBatsmanRow({
  row,
  selected,
  onPress,
}: {
  row: BatsmanPickerPlayerRow;
  selected: boolean;
  onPress: (userId: string) => void;
}): ReactElement {
  return (
    <PlayerSelectRow
      userId={row.userId}
      firstName={row.firstName}
      lastName={row.lastName}
      profilePhotoUrl={row.profilePhotoUrl}
      subtitle={batsmanSubtitle(row)}
      selectable={row.selectable}
      selected={selected}
      onPress={onPress}
      chrome="border"
    />
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: OPTION_BORDER,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  closeButton: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetFill: {
    flex: 1,
  },
  listSheetRoot: {
    flex: 1,
    flexDirection: 'column',
  },
  flexList: {
    flex: 1,
  },
  listStepBody: {
    flex: 1,
  },
  fixedControls: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.caption,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#5B6B7A',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeStep: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 0,
    overflow: 'visible',
  },
  bodyPad: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  grid: {
    gap: 16,
    overflow: 'visible',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'visible',
  },
  gridCompact: {
    gap: 10,
  },
  gridRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gridPad: {
    flex: 1,
  },
  /** Button adds px-5 via className; override padding here so labels fit 4-up. */
  optionButtonCompact: {
    flex: 1,
    height: 36,
    minHeight: 36,
    maxHeight: 36,
    borderRadius: 15,
    paddingHorizontal: 8,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(1, 64, 109, 0.35)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    overflow: 'hidden',
    paddingTop: MODAL_CARD_PAD_TOP,
    borderRadius: radius,
    backgroundColor: '#FFFFFF',
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  caughtQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  /** flex + height via style — NativeWind className alone can fail in the sheet portal. */
  optionButton: {
    flex: 1,
    height: 44,
    minHeight: 44,
    maxHeight: 44,
    borderRadius: radius,
  },
  /** Faint navy shadow for unselected tertiary tiles (CSS-like 0 4px 12px -8px). */
  optionButtonIdle: {
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  chip: {
    minHeight: 40,
    borderRadius: radius,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  chipDefault: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: OPTION_BORDER,
  },
  chipSelected: {
    backgroundColor: FIELD_ORANGE,
    borderWidth: 1.5,
    borderColor: FIELD_ORANGE,
  },
  inlineConfirm: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
  },
  confirmFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: OPTION_BORDER,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  summaryLine: {
    marginBottom: 8,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 15,
    lineHeight: 20,
    color: NAVY,
    textAlign: 'center',
  },
});

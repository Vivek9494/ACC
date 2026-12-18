import { Ionicons } from '@expo/vector-icons';
import type { FielderPickerPlayerRow, FielderPickerResponse, SquadPlayerView } from '@acc/types';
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
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddExternalBowlerDialog } from './AddExternalBowlerDialog';
import { PlayerSelectRow } from './PlayerSelectRow';
import {
  AppBottomSheet,
  WICKET_SHEET_SNAP_TIMING,
  type AppBottomSheetHandle,
} from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { ApiRequestError, getFielderPicker } from '@acc/api-client';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const OPTION_BORDER = '#DCEBEE';
const SUBTITLE_MUTED = '#4F7393';
/** Same 85% list snap as the Wicket fielder step. */
const LIST_SNAP_FRACTION = 0.85;

export interface CatchDropFielderPickerHandle {
  present: () => void;
  dismiss: () => void;
}

export interface CatchDropFielderPickerProps {
  matchId: string;
  inningsId: string;
  bowlingSquad: SquadPlayerView[];
  /** Bump after deliveries so the preloaded list stays fresh. */
  pickerEpoch?: number;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (fielderId: string) => void;
}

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
            ? 'WK'
            : 'Fielder'
      }
      selectable
      selected={selected}
      onPress={onPress}
      chrome="border"
    />
  );
});

/**
 * Dropped-catch fielder picker — AppBottomSheet matching the Wicket Caught
 * fielder list (85% snap, PlayerSelectRow, pinned confirm).
 */
export const CatchDropFielderPicker = forwardRef<
  CatchDropFielderPickerHandle,
  CatchDropFielderPickerProps
>(function CatchDropFielderPicker(
  {
    matchId,
    inningsId,
    bowlingSquad: bowlingSquadProp,
    pickerEpoch = 0,
    onOpen,
    onCancel,
    onConfirm,
  },
  ref,
): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipCancelOnDismissRef = useRef(false);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const bowlingSquad = bowlingSquadProp ?? [];
  const snapPoints = useMemo(
    () => [Math.round(windowHeight * LIST_SNAP_FRACTION)] as Array<string | number>,
    [windowHeight],
  );

  const [fielderData, setFielderData] = useState<FielderPickerResponse | null>(null);
  const [fielderError, setFielderError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [showAddExternal, setShowAddExternal] = useState(false);

  const wicketKeeperId = useMemo(
    () => bowlingSquad.find((p) => p.isWicketKeeper)?.userId ?? null,
    [bowlingSquad],
  );

  const players = fielderData?.players ?? [];
  const isExternalSide = fielderData?.bowlingSideIsExternal === true;
  const showAddFielderByName =
    isExternalSide && fielderData?.externalPlayingXiConfirmed !== true;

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

  /** Preload while the scoring screen is up — sheet opens with players ready. */
  useEffect(() => {
    if (!matchId || !inningsId) return;
    void loadFielders();
  }, [inningsId, loadFielders, matchId, pickerEpoch]);

  const resetLocal = useCallback(() => {
    setPendingId(null);
    setShowAddExternal(false);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      present: () => {
        skipCancelOnDismissRef.current = false;
        resetLocal();
        onOpen?.();
        sheetRef.current?.present();
        void loadFielders();
      },
      dismiss: () => {
        skipCancelOnDismissRef.current = true;
        resetLocal();
        sheetRef.current?.dismiss();
      },
    }),
    [loadFielders, onOpen, resetLocal],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    resetLocal();
    sheetRef.current?.dismiss();
    onCancel();
  }, [onCancel, resetLocal]);

  const handleConfirm = useCallback(() => {
    if (!pendingId) return;
    skipCancelOnDismissRef.current = true;
    const fielderId = pendingId;
    resetLocal();
    sheetRef.current?.dismiss();
    onConfirm(fielderId);
  }, [onConfirm, pendingId, resetLocal]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<FielderPickerPlayerRow>) => (
      <MemoFielderRow
        row={item}
        wicketKeeperId={wicketKeeperId}
        selected={pendingId === item.userId}
        onPress={(userId) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          setPendingId(userId);
        }}
      />
    ),
    [pendingId, wicketKeeperId],
  );

  const listPad = { paddingHorizontal: 20, paddingBottom: 12, gap: 8 };

  return (
    <>
      <AppBottomSheet
        ref={sheetRef}
        wrapInBottomSheetView={false}
        hapticOnPresent
        snapPoints={snapPoints}
        index={0}
        animationConfigs={WICKET_SHEET_SNAP_TIMING}
        enableContentPanningGesture={false}
        onDismiss={() => {
          resetLocal();
          if (!skipCancelOnDismissRef.current) {
            onCancel();
          }
          skipCancelOnDismissRef.current = false;
        }}
      >
        <View style={styles.listSheetRoot}>
          <View style={styles.header}>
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
                Who dropped the catch?
              </Text>
              <Text
                style={{
                  marginTop: 2,
                  fontFamily: 'Montserrat_400Regular',
                  fontSize: 14,
                  lineHeight: 18,
                  color: SUBTITLE_MUTED,
                  textAlign: 'left',
                }}
                numberOfLines={1}
              >
                Doesn't change the score or the over.
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={CLOSE_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={18} color={NAVY} />
            </Pressable>
          </View>

          {fielderError && players.length === 0 ? (
            <View className="gap-2 px-5 py-3">
              <Text className="font-sans text-sm text-primary">{fielderError}</Text>
              <Button label="Retry" onPress={() => void loadFielders()} className="" />
            </View>
          ) : (
            <BottomSheetFlatList
              data={players}
              keyExtractor={(row: FielderPickerPlayerRow) => row.userId}
              style={styles.flexList}
              contentContainerStyle={listPad}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={8}
              windowSize={5}
              ListEmptyComponent={
                <Text className="py-3 text-center font-sans text-sm text-on-surface-variant">
                  {isExternalSide
                    ? 'No fielders added yet. Add the fielder by name below.'
                    : 'No bowling-side players available. Lock the Playing 11 before the match.'}
                </Text>
              }
              renderItem={renderItem}
              ListFooterComponent={
                showAddFielderByName ? (
                  <Button
                    variant="tertiary"
                    label="Add Fielder by Name"
                    onPress={() => setShowAddExternal(true)}
                    className="mt-2"
                  />
                ) : null
              }
            />
          )}

          <View style={[styles.confirmFooter, { paddingBottom: 12 + insets.bottom }]}>
            <Button
              label="Record Dropped Catch"
              variant="primary"
              onPress={handleConfirm}
              disabled={!pendingId}
              className="w-full"
            />
          </View>
        </View>
      </AppBottomSheet>

      <AddExternalBowlerDialog
        visible={showAddExternal}
        matchId={matchId}
        inningsId={inningsId}
        onCancel={() => setShowAddExternal(false)}
        onAdded={() => {
          setShowAddExternal(false);
          void loadFielders();
        }}
      />
    </>
  );
});

const styles = StyleSheet.create({
  listSheetRoot: {
    flex: 1,
    flexDirection: 'column',
  },
  flexList: {
    flex: 1,
  },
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
  confirmFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: OPTION_BORDER,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
});

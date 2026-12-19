import { ApiRequestError, getFielderPicker } from '@acc/api-client';
import type { FielderPickerPlayerRow, FielderPickerResponse, SquadPlayerView } from '@acc/types';
import { AppBottomSheet, Button, Text, WICKET_SHEET_SNAP_TIMING } from '@acc/ui';
import { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import {
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
  type FlatListProps,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DialogHeader,
  OPTION_BORDER,
  type DialogHandle,
  type DialogSurface,
} from '../dialog/chrome';
import { HostedModal, useModalSurface } from '../dialog/modal';
import { useSheetSurface } from '../dialog/sheet';
import type {
  AddExternalPlayerDialogProps,
  WicketPickerList,
  WicketPlayerRowProps,
} from '../wicket/WicketDismissalContent';

/** Same 85% list snap as the Wicket fielder step. */
const LIST_SNAP_FRACTION = 0.85;
const MODAL_LIST_MAX_HEIGHT = 680;

export type CatchDropFielderPickerHandle = DialogHandle;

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

/** App-provided player row and add-by-name dialog. */
export interface CatchDropSlots {
  PlayerRow: ComponentType<WicketPlayerRowProps>;
  AddFielderDialog: ComponentType<AddExternalPlayerDialogProps>;
}

const MemoFielderRow = memo(function MemoFielderRow({
  row,
  wicketKeeperId,
  selected,
  onPress,
  PlayerRow,
}: {
  row: FielderPickerPlayerRow;
  wicketKeeperId: string | null;
  selected: boolean;
  onPress: (userId: string) => void;
  PlayerRow: ComponentType<WicketPlayerRowProps>;
}): ReactElement {
  return (
    <PlayerRow
      userId={row.userId}
      firstName={row.firstName}
      lastName={row.lastName}
      profilePhotoUrl={row.profilePhotoUrl}
      subtitle={row.isCurrentBowler ? 'Bowler' : row.userId === wicketKeeperId ? 'WK' : 'Fielder'}
      selectable
      selected={selected}
      onPress={onPress}
      chrome="border"
    />
  );
});

/** Fielder list (preloaded per epoch), pending pick, confirm vs cancel on close. */
export function useCatchDropPicker(
  {
    matchId,
    inningsId,
    bowlingSquad: bowlingSquadProp,
    pickerEpoch = 0,
    onOpen,
    onCancel,
    onConfirm,
  }: CatchDropFielderPickerProps,
  surface: DialogSurface,
) {
  const skipCancelOnDismissRef = useRef(false);
  const bowlingSquad = bowlingSquadProp ?? [];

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
  const showAddFielderByName = isExternalSide && fielderData?.externalPlayingXiConfirmed !== true;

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

  /** Preload while the scoring screen is up — picker opens with players ready. */
  useEffect(() => {
    if (!matchId || !inningsId) return;
    void loadFielders();
  }, [inningsId, loadFielders, matchId, pickerEpoch]);

  const resetLocal = useCallback(() => {
    setPendingId(null);
    setShowAddExternal(false);
  }, []);

  const handle = useMemo<DialogHandle>(
    () => ({
      present: () => {
        skipCancelOnDismissRef.current = false;
        resetLocal();
        onOpen?.();
        surface.show();
        void loadFielders();
      },
      dismiss: () => {
        skipCancelOnDismissRef.current = true;
        resetLocal();
        surface.hide();
      },
    }),
    [loadFielders, onOpen, resetLocal, surface],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    resetLocal();
    surface.hide();
    onCancel();
  }, [onCancel, resetLocal, surface]);

  const handleDismissed = useCallback(() => {
    resetLocal();
    if (!skipCancelOnDismissRef.current) {
      onCancel();
    }
    skipCancelOnDismissRef.current = false;
  }, [onCancel, resetLocal]);

  const handleConfirm = useCallback(() => {
    if (!pendingId) return;
    skipCancelOnDismissRef.current = true;
    const fielderId = pendingId;
    resetLocal();
    surface.hide();
    onConfirm(fielderId);
  }, [onConfirm, pendingId, resetLocal, surface]);

  return {
    matchId,
    inningsId,
    handle,
    handleClose,
    handleDismissed,
    handleConfirm,
    loadFielders,
    players,
    fielderError,
    isExternalSide,
    showAddFielderByName,
    wicketKeeperId,
    pendingId,
    setPendingId,
    showAddExternal,
    setShowAddExternal,
  };
}

export type CatchDropController = ReturnType<typeof useCatchDropPicker>;

export function CatchDropContent({
  picker,
  PlayerRow,
  PickerList,
  footerInset,
}: {
  picker: CatchDropController;
  PlayerRow: ComponentType<WicketPlayerRowProps>;
  PickerList: WicketPickerList;
  /** Extra bottom padding under the confirm button (safe area on mobile). */
  footerInset: number;
}): ReactElement {
  const { pendingId, setPendingId, wicketKeeperId } = picker;
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<FielderPickerPlayerRow>) => (
      <MemoFielderRow
        row={item}
        wicketKeeperId={wicketKeeperId}
        selected={pendingId === item.userId}
        PlayerRow={PlayerRow}
        onPress={(userId) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          setPendingId(userId);
        }}
      />
    ),
    [PlayerRow, pendingId, setPendingId, wicketKeeperId],
  );

  return (
    <View style={styles.root}>
      <DialogHeader
        title="Who dropped the catch?"
        titleLines={2}
        subtitle="Doesn't change the score or the over."
        subtitleLines={1}
        onClose={picker.handleClose}
      />

      {picker.fielderError && picker.players.length === 0 ? (
        <View className="gap-2 px-5 py-3">
          <Text className="font-sans text-sm text-primary">{picker.fielderError}</Text>
          <Button label="Retry" onPress={() => void picker.loadFielders()} className="" />
        </View>
      ) : (
        <PickerList
          data={picker.players}
          keyExtractor={(row: FielderPickerPlayerRow) => row.userId}
          style={styles.flexList}
          contentContainerStyle={styles.listPad}
          keyboardShouldPersistTaps="handled"
          // Squad-sized: mount every row so none is missing until scrolled (or unreachable by Tab).
          initialNumToRender={picker.players.length}
          ListEmptyComponent={
            <Text className="py-3 text-center font-sans text-sm text-on-surface-variant">
              {picker.isExternalSide
                ? 'No fielders added yet. Add the fielder by name below.'
                : 'No bowling-side players available. Lock the Playing 11 before the match.'}
            </Text>
          }
          renderItem={renderItem}
          ListFooterComponent={
            picker.showAddFielderByName ? (
              <Button
                variant="tertiary"
                label="Add Fielder by Name"
                onPress={() => picker.setShowAddExternal(true)}
                className="mt-2"
              />
            ) : null
          }
        />
      )}

      <View style={[styles.confirmFooter, { paddingBottom: 12 + footerInset }]}>
        <Button
          label="Record Dropped Catch"
          variant="primary"
          onPress={picker.handleConfirm}
          disabled={!pendingId}
          className="w-full"
        />
      </View>
    </View>
  );
}

function AddFielder({
  picker,
  AddFielderDialog,
}: {
  picker: CatchDropController;
  AddFielderDialog: ComponentType<AddExternalPlayerDialogProps>;
}): ReactElement {
  return (
    <AddFielderDialog
      visible={picker.showAddExternal}
      matchId={picker.matchId}
      inningsId={picker.inningsId}
      onCancel={() => picker.setShowAddExternal(false)}
      onAdded={() => {
        picker.setShowAddExternal(false);
        void picker.loadFielders();
      }}
    />
  );
}

function SheetPickerList<T>(props: FlatListProps<T>): ReactElement {
  return <BottomSheetFlatList {...props} />;
}

function ModalPickerList<T>(props: FlatListProps<T>): ReactElement {
  return <FlatList {...props} />;
}

type CatchDropPresentationProps = CatchDropFielderPickerProps & { slots: CatchDropSlots };

/**
 * Dropped-catch fielder picker — AppBottomSheet matching the Wicket Caught
 * fielder list (85% snap, PlayerSelectRow, pinned confirm).
 */
export const CatchDropFielderSheet = forwardRef<
  CatchDropFielderPickerHandle,
  CatchDropPresentationProps
>(function CatchDropFielderSheet({ slots, ...props }, ref): ReactElement {
  const { sheetRef, surface } = useSheetSurface();
  const picker = useCatchDropPicker(props, surface);
  useImperativeHandle(ref, () => picker.handle, [picker.handle]);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const snapPoints = useMemo(
    () => [Math.round(windowHeight * LIST_SNAP_FRACTION)] as Array<string | number>,
    [windowHeight],
  );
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
        onDismiss={picker.handleDismissed}
      >
        <CatchDropContent
          picker={picker}
          PlayerRow={slots.PlayerRow}
          PickerList={SheetPickerList}
          footerInset={insets.bottom}
        />
      </AppBottomSheet>
      <AddFielder picker={picker} AddFielderDialog={slots.AddFielderDialog} />
    </>
  );
});

/** Cockpit dropped-catch picker: centred card, fixed list height; Enter records the selected fielder. */
export const CatchDropFielderModal = forwardRef<
  CatchDropFielderPickerHandle,
  CatchDropPresentationProps
>(function CatchDropFielderModal({ slots, ...props }, ref): ReactElement {
  const { open, surface, onHiddenRef } = useModalSurface();
  const picker = useCatchDropPicker(props, surface);
  useLayoutEffect(() => {
    onHiddenRef.current = picker.handleDismissed;
  });
  useImperativeHandle(ref, () => picker.handle, [picker.handle]);
  const { height: windowHeight } = useWindowDimensions();
  const height = Math.min(Math.round(windowHeight * 0.8), MODAL_LIST_MAX_HEIGHT);
  return (
    <>
      <HostedModal
        open={open}
        onRequestClose={picker.handleClose}
        onSubmit={picker.handleConfirm}
        cardStyle={{ height, paddingBottom: 0 }}
        content={
          <CatchDropContent
            picker={picker}
            PlayerRow={slots.PlayerRow}
            PickerList={ModalPickerList}
            footerInset={0}
          />
        }
      />
      <AddFielder picker={picker} AddFielderDialog={slots.AddFielderDialog} />
    </>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'column',
  },
  flexList: {
    flex: 1,
  },
  listPad: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 8,
  },
  confirmFooter: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: OPTION_BORDER,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
});

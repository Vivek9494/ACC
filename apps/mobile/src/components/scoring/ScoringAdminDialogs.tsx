import { Ionicons } from '@expo/vector-icons';
import { isOversRevisionAllowed, minimumOversAllotmentFromLegalBalls } from '@acc/types';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type MutableRefObject,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const OPTION_BORDER = '#DCEBEE';
const SUBTITLE_MUTED = '#4F7393';
const FIELD_BORDER = '#DCEBEE';

export interface ScoringSheetHandle {
  present: () => void;
  dismiss: () => void;
}

function SheetChrome({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
}): ReactElement {
  return (
    <>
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
            numberOfLines={1}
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
                color: SUBTITLE_MUTED,
                textAlign: 'left',
              }}
              numberOfLines={3}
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
      <View style={styles.body}>{children}</View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
}

function createSheetHandle(
  sheetRef: RefObject<AppBottomSheetHandle | null>,
  onOpen: (() => void) | undefined,
  resetLocal: () => void,
  skipCancelOnDismissRef: MutableRefObject<boolean>,
): ScoringSheetHandle {
  return {
    present: () => {
      skipCancelOnDismissRef.current = false;
      resetLocal();
      onOpen?.();
      sheetRef.current?.present();
    },
    dismiss: () => {
      skipCancelOnDismissRef.current = true;
      resetLocal();
      sheetRef.current?.dismiss();
    },
  };
}

export interface EndInningsConfirmDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const EndInningsConfirmDialog = forwardRef<
  ScoringSheetHandle,
  EndInningsConfirmDialogProps
>(function EndInningsConfirmDialog({ onOpen, onCancel, onConfirm }, ref): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipCancelOnDismissRef = useRef(false);

  const resetLocal = useCallback(() => undefined, []);

  useImperativeHandle(
    ref,
    () => createSheetHandle(sheetRef, onOpen, resetLocal, skipCancelOnDismissRef),
    [onOpen, resetLocal],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    sheetRef.current?.dismiss();
    onCancel();
  }, [onCancel]);

  return (
    <AppBottomSheet
      ref={sheetRef}
      hapticOnPresent
      onDismiss={() => {
        if (!skipCancelOnDismissRef.current) {
          onCancel();
        }
        skipCancelOnDismissRef.current = false;
      }}
    >
      <SheetChrome
        title="End Inning?"
        subtitle="Are you sure you want to end this inning? This action cannot be undone."
        onClose={handleClose}
        footer={
          <Button
            label="End Inning"
            variant="destructive"
            onPress={() => {
              skipCancelOnDismissRef.current = true;
              sheetRef.current?.dismiss();
              onConfirm();
            }}
            className="w-full"
          />
        }
      >
        <View />
      </SheetChrome>
    </AppBottomSheet>
  );
});

export interface ChangeTargetBlockedDialogProps {
  onOpen?: () => void;
  onClose: () => void;
}

/** Shown when Change Target is tapped before the chase innings has begun (§12.2). */
export const ChangeTargetBlockedDialog = forwardRef<
  ScoringSheetHandle,
  ChangeTargetBlockedDialogProps
>(function ChangeTargetBlockedDialog({ onOpen, onClose }, ref): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipCancelOnDismissRef = useRef(false);
  const resetLocal = useCallback(() => undefined, []);

  useImperativeHandle(
    ref,
    () => createSheetHandle(sheetRef, onOpen, resetLocal, skipCancelOnDismissRef),
    [onOpen, resetLocal],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    sheetRef.current?.dismiss();
    onClose();
  }, [onClose]);

  return (
    <AppBottomSheet
      ref={sheetRef}
      hapticOnPresent
      onDismiss={() => {
        if (!skipCancelOnDismissRef.current) {
          onClose();
        }
        skipCancelOnDismissRef.current = false;
      }}
    >
      <SheetChrome
        title="Change Target"
        subtitle="Target can only be changed during the second innings. The first innings is still in progress."
        onClose={handleClose}
        footer={
          <Button
            label="OK"
            variant="primary"
            onPress={handleClose}
            className="w-full"
          />
        }
      >
        <View />
      </SheetChrome>
    </AppBottomSheet>
  );
});

const SCORING_NOT_ALLOWED_AUTO_DISMISS_MS = 5000;

export interface ScoringNotAllowedDialogProps {
  visible: boolean;
  message: string;
  onClose: () => void;
}

/** Shown when a scoring write or picker is blocked because the match is no longer live. */
export function ScoringNotAllowedDialog({
  visible,
  message,
  onClose,
}: ScoringNotAllowedDialogProps): React.ReactElement {
  useEffect(() => {
    if (!visible) {
      return;
    }
    const timer = setTimeout(onClose, SCORING_NOT_ALLOWED_AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [visible, onClose]);

  return (
    <Dialog
      visible={visible}
      title="Scoring unavailable"
      onClose={onClose}
      footer={<Button label="Cancel" variant="tertiary" onPress={onClose} className="" />}
    >
      <Text className="font-sans text-sm text-on-surface">{message}</Text>
    </Dialog>
  );
}

export interface ChangeTargetDialogProps {
  currentTarget: number | null;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (target: number) => void;
}

export const ChangeTargetDialog = forwardRef<ScoringSheetHandle, ChangeTargetDialogProps>(
  function ChangeTargetDialog(
    { currentTarget, onOpen, onCancel, onConfirm },
    ref,
  ): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
    const skipCancelOnDismissRef = useRef(false);
    const [value, setValue] = useState('');

    const resetLocal = useCallback(() => {
      setValue(currentTarget != null ? String(currentTarget) : '');
    }, [currentTarget]);

    useImperativeHandle(
      ref,
      () => createSheetHandle(sheetRef, onOpen, resetLocal, skipCancelOnDismissRef),
      [onOpen, resetLocal],
    );

    const handleClose = useCallback(() => {
      skipCancelOnDismissRef.current = true;
      sheetRef.current?.dismiss();
      onCancel();
    }, [onCancel]);

    const parsed = Number.parseInt(value, 10);
    const valid = Number.isFinite(parsed) && parsed >= 1;

    return (
      <AppBottomSheet
        ref={sheetRef}
        hapticOnPresent
        onDismiss={() => {
          if (!skipCancelOnDismissRef.current) {
            onCancel();
          }
          skipCancelOnDismissRef.current = false;
        }}
      >
        <SheetChrome
          title="Change Target"
          onClose={handleClose}
          footer={
            <Button
              label="Confirm"
              variant="primary"
              disabled={!valid}
              onPress={() => {
                if (!valid) return;
                skipCancelOnDismissRef.current = true;
                sheetRef.current?.dismiss();
                onConfirm(parsed);
              }}
              className="w-full"
            />
          }
        >
          <Text style={styles.fieldLabel}>Revised target (runs to win)</Text>
          <BottomSheetTextInput
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            placeholder={currentTarget != null ? String(currentTarget) : 'e.g. 145'}
            placeholderTextColor={SUBTITLE_MUTED}
            style={styles.field}
          />
        </SheetChrome>
      </AppBottomSheet>
    );
  },
);

export interface ChangeOversDialogProps {
  currentOvers: number | null;
  legalBalls: number;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (overs: number) => void;
}

export const ChangeOversDialog = forwardRef<ScoringSheetHandle, ChangeOversDialogProps>(
  function ChangeOversDialog(
    { currentOvers, legalBalls, onOpen, onCancel, onConfirm },
    ref,
  ): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
    const skipCancelOnDismissRef = useRef(false);
    const [value, setValue] = useState('');

    const resetLocal = useCallback(() => {
      setValue(currentOvers != null ? String(currentOvers) : '');
    }, [currentOvers]);

    useImperativeHandle(
      ref,
      () => createSheetHandle(sheetRef, onOpen, resetLocal, skipCancelOnDismissRef),
      [onOpen, resetLocal],
    );

    const handleClose = useCallback(() => {
      skipCancelOnDismissRef.current = true;
      sheetRef.current?.dismiss();
      onCancel();
    }, [onCancel]);

    const parsed = Number.parseInt(value, 10);
    const isPositiveInt = Number.isFinite(parsed) && parsed >= 1;
    const revisionAllowed = isPositiveInt && isOversRevisionAllowed(legalBalls, parsed);
    const valid = revisionAllowed;
    const minWholeOvers = minimumOversAllotmentFromLegalBalls(legalBalls);
    const oversError =
      isPositiveInt && !revisionAllowed
        ? `Total overs cannot be less than overs already bowled (${minWholeOvers}).`
        : undefined;

    return (
      <AppBottomSheet
        ref={sheetRef}
        hapticOnPresent
        onDismiss={() => {
          if (!skipCancelOnDismissRef.current) {
            onCancel();
          }
          skipCancelOnDismissRef.current = false;
        }}
      >
        <SheetChrome
          title="Change Overs"
          onClose={handleClose}
          footer={
            <Button
              label="Confirm"
              variant="primary"
              disabled={!valid}
              onPress={() => {
                if (!valid) return;
                skipCancelOnDismissRef.current = true;
                sheetRef.current?.dismiss();
                onConfirm(parsed);
              }}
              className="w-full"
            />
          }
        >
          <Text style={styles.fieldLabel}>Enter Overs</Text>
          <BottomSheetTextInput
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            placeholder="e.g. 20"
            placeholderTextColor={SUBTITLE_MUTED}
            style={[styles.field, oversError ? styles.fieldError : null]}
          />
          {oversError ? <Text style={styles.errorText}>{oversError}</Text> : null}
        </SheetChrome>
      </AppBottomSheet>
    );
  },
);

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
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 8,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: OPTION_BORDER,
  },
  fieldLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    lineHeight: 18,
    color: SUBTITLE_MUTED,
  },
  field: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 15,
    color: NAVY,
    backgroundColor: '#FFFFFF',
  },
  fieldError: {
    borderColor: '#B05611',
  },
  errorText: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#B05611',
  },
});

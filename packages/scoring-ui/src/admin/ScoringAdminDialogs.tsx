import { fonts, radius } from '@acc/theme';
import {
  isOversRevisionAllowed,
  oversBelowBowledMessage,
  SCORER_REVOKED_MATCH_CANCELLED_MESSAGE,
  SCORER_REVOKED_MID_MATCH_MESSAGE,
  ScorerRevokedReason,
  type ScorerRevokedReason as ScorerRevokedReasonType,
} from '@acc/types';
import type { InningsEndSummary } from '@acc/scoring';
import { AppBottomSheet, Button, Dialog, Text } from '@acc/ui';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import {
  DialogHeader,
  NAVY,
  OPTION_BORDER,
  SUBTITLE_MUTED,
  type DialogHandle,
  type DialogSurface,
} from '../dialog/chrome';
import { HostedModal, useModalSurface } from '../dialog/modal';
import { useSheetSurface } from '../dialog/sheet';

export type ScoringSheetHandle = DialogHandle;

/** Close-vs-confirm bookkeeping shared by the admin sheets: a swipe / backdrop close counts as cancel. */
function useAdminDialog(
  {
    onOpen,
    onCancel,
    resetLocal,
  }: { onOpen?: () => void; onCancel: () => void; resetLocal: () => void },
  surface: DialogSurface,
) {
  const skipCancelOnDismissRef = useRef(false);

  const handle = useMemo<DialogHandle>(
    () => ({
      present: () => {
        skipCancelOnDismissRef.current = false;
        resetLocal();
        onOpen?.();
        surface.show();
      },
      dismiss: () => {
        skipCancelOnDismissRef.current = true;
        resetLocal();
        surface.hide();
      },
    }),
    [onOpen, resetLocal, surface],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    surface.hide();
    onCancel();
  }, [onCancel, surface]);

  const handleDismissed = useCallback(() => {
    if (!skipCancelOnDismissRef.current) {
      onCancel();
    }
    skipCancelOnDismissRef.current = false;
  }, [onCancel]);

  /** Close without the cancel callback, then run `action`. */
  const closeThen = useCallback(
    (action: () => void) => {
      skipCancelOnDismissRef.current = true;
      surface.hide();
      action();
    },
    [surface],
  );

  return { handle, handleClose, handleDismissed, closeThen };
}

type AdminDialogController = ReturnType<typeof useAdminDialog>;

function AdminChrome({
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
      <DialogHeader title={title} subtitle={subtitle} subtitleLines={3} onClose={onClose} />
      {children ? <View style={styles.body}>{children}</View> : null}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
}

/** Mobile sheet / cockpit modal shell around one admin dialog's content. */
function useAdminPresentation(
  modal: boolean,
  args: { onOpen?: () => void; onCancel: () => void; resetLocal: () => void },
) {
  const sheet = useSheetSurface();
  const modalSurface = useModalSurface();
  const dialog = useAdminDialog(args, modal ? modalSurface.surface : sheet.surface);
  useLayoutEffect(() => {
    modalSurface.onHiddenRef.current = dialog.handleDismissed;
  });

  function render(content: ReactNode, onSubmit?: () => void): ReactElement {
    if (modal) {
      return (
        <HostedModal
          open={modalSurface.open}
          onRequestClose={dialog.handleClose}
          onSubmit={onSubmit}
          content={content}
        />
      );
    }
    return (
      <AppBottomSheet ref={sheet.sheetRef} hapticOnPresent onDismiss={dialog.handleDismissed}>
        {content}
      </AppBottomSheet>
    );
  }

  return { dialog, render };
}

function NumberField({
  modal,
  style,
  ...props
}: TextInputProps & { modal: boolean }): ReactElement {
  const common: TextInputProps = {
    ...props,
    keyboardType: 'number-pad',
    placeholderTextColor: SUBTITLE_MUTED,
    style: [styles.field, style],
  };
  return modal ? <TextInput {...common} autoFocus /> : <BottomSheetTextInput {...common} />;
}

const noReset = (): void => undefined;

// ——— End Innings ———

export interface EndInningsConfirmDialogProps {
  /** Set when the innings has already ended (all out / overs / target): the hand-off card. */
  summary?: InningsEndSummary | null;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export function EndInningsContent({
  dialog,
  summary = null,
  onConfirm,
}: {
  dialog: AdminDialogController;
  summary?: InningsEndSummary | null;
  onConfirm: () => void;
}): ReactElement {
  return (
    <AdminChrome
      title={summary ? summary.title : 'End Inning?'}
      subtitle={
        summary
          ? (summary.chaseLine ?? undefined)
          : 'Are you sure you want to end this inning? This action cannot be undone.'
      }
      onClose={dialog.handleClose}
      footer={
        <View style={styles.footerRow}>
          <View style={styles.footerCell}>
            <Button
              label="Cancel"
              variant="tertiary"
              onPress={dialog.handleClose}
              className="w-full"
            />
          </View>
          <View style={styles.footerCell}>
            <Button
              label={summary ? summary.actionLabel : 'End Inning'}
              variant={summary ? 'primary' : 'destructive'}
              onPress={() => dialog.closeThen(onConfirm)}
              className="w-full"
            />
          </View>
        </View>
      }
    >
      <View />
    </AdminChrome>
  );
}

function createEndInnings(modal: boolean) {
  return forwardRef<ScoringSheetHandle, EndInningsConfirmDialogProps>(
    function EndInningsConfirmDialog({ summary, onOpen, onCancel, onConfirm }, ref): ReactElement {
      const { dialog, render } = useAdminPresentation(modal, {
        onOpen,
        onCancel,
        resetLocal: noReset,
      });
      useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
      // Ending a live innings is destructive (no Enter). Once it is over, handing off is safe.
      return render(
        <EndInningsContent dialog={dialog} summary={summary} onConfirm={onConfirm} />,
        summary ? () => dialog.closeThen(onConfirm) : undefined,
      );
    },
  );
}

export const EndInningsConfirmSheet = createEndInnings(false);
export const EndInningsConfirmModal = createEndInnings(true);

// ——— Change Target blocked ———

export interface ChangeTargetBlockedDialogProps {
  onOpen?: () => void;
  onClose: () => void;
}

export function ChangeTargetBlockedContent({
  dialog,
}: {
  dialog: AdminDialogController;
}): ReactElement {
  return (
    <AdminChrome
      title="Change Target"
      subtitle="Target can only be changed during the second innings. The first innings is still in progress."
      onClose={dialog.handleClose}
      footer={
        <Button label="OK" variant="primary" onPress={dialog.handleClose} className="w-full" />
      }
    />
  );
}

/** Shown when Change Target is tapped before the chase innings has begun (§12.2). */
function createChangeTargetBlocked(modal: boolean) {
  return forwardRef<ScoringSheetHandle, ChangeTargetBlockedDialogProps>(
    function ChangeTargetBlockedDialog({ onOpen, onClose }, ref): ReactElement {
      const { dialog, render } = useAdminPresentation(modal, {
        onOpen,
        onCancel: onClose,
        resetLocal: noReset,
      });
      useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
      return render(<ChangeTargetBlockedContent dialog={dialog} />, dialog.handleClose);
    },
  );
}

export const ChangeTargetBlockedSheet = createChangeTargetBlocked(false);
export const ChangeTargetBlockedModal = createChangeTargetBlocked(true);

// ——— Change Target ———

export interface ChangeTargetDialogProps {
  currentTarget: number | null;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (target: number) => void;
}

function parseTarget(value: string): number | null {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
}

export function ChangeTargetContent({
  dialog,
  modal,
  currentTarget,
  value,
  onChangeValue,
  onConfirm,
}: {
  dialog: AdminDialogController;
  modal: boolean;
  currentTarget: number | null;
  value: string;
  onChangeValue: (value: string) => void;
  onConfirm: (target: number) => void;
}): ReactElement {
  const parsed = parseTarget(value);
  return (
    <AdminChrome
      title="Change Target"
      onClose={dialog.handleClose}
      footer={
        <Button
          label="Confirm"
          variant="primary"
          disabled={parsed == null}
          onPress={() => {
            if (parsed == null) return;
            dialog.closeThen(() => onConfirm(parsed));
          }}
          className="w-full"
        />
      }
    >
      <Text style={styles.fieldLabel}>Revised target (runs to win)</Text>
      <NumberField
        modal={modal}
        value={value}
        onChangeText={onChangeValue}
        placeholder={currentTarget != null ? String(currentTarget) : 'e.g. 145'}
      />
    </AdminChrome>
  );
}

function createChangeTarget(modal: boolean) {
  return forwardRef<ScoringSheetHandle, ChangeTargetDialogProps>(function ChangeTargetDialog(
    { currentTarget, onOpen, onCancel, onConfirm },
    ref,
  ): ReactElement {
    const [value, setValue] = useState('');
    const resetLocal = useCallback(() => {
      setValue(currentTarget != null ? String(currentTarget) : '');
    }, [currentTarget]);
    const { dialog, render } = useAdminPresentation(modal, { onOpen, onCancel, resetLocal });
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    const parsed = parseTarget(value);
    return render(
      <ChangeTargetContent
        dialog={dialog}
        modal={modal}
        currentTarget={currentTarget}
        value={value}
        onChangeValue={setValue}
        onConfirm={onConfirm}
      />,
      () => {
        if (parsed != null) dialog.closeThen(() => onConfirm(parsed));
      },
    );
  });
}

export const ChangeTargetSheet = createChangeTarget(false);
export const ChangeTargetModal = createChangeTarget(true);

// ——— Change Overs ———

export interface ChangeOversDialogProps {
  currentOvers: number | null;
  legalBalls: number;
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (overs: number) => void;
}

/** Valid revised allotment, or the error to show (null error while the field is not a positive number). */
export function validateOvers(
  value: string,
  legalBalls: number,
): { overs: number | null; error?: string } {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return { overs: null };
  if (isOversRevisionAllowed(legalBalls, parsed)) return { overs: parsed };
  return { overs: null, error: oversBelowBowledMessage(legalBalls) };
}

export function ChangeOversContent({
  dialog,
  modal,
  legalBalls,
  value,
  onChangeValue,
  onConfirm,
}: {
  dialog: AdminDialogController;
  modal: boolean;
  legalBalls: number;
  value: string;
  onChangeValue: (value: string) => void;
  onConfirm: (overs: number) => void;
}): ReactElement {
  const { overs, error } = validateOvers(value, legalBalls);
  return (
    <AdminChrome
      title="Change Overs"
      onClose={dialog.handleClose}
      footer={
        <Button
          label="Confirm"
          variant="primary"
          disabled={overs == null}
          onPress={() => {
            if (overs == null) return;
            dialog.closeThen(() => onConfirm(overs));
          }}
          className="w-full"
        />
      }
    >
      <Text style={styles.fieldLabel}>Enter Overs</Text>
      <NumberField
        modal={modal}
        value={value}
        onChangeText={onChangeValue}
        placeholder="e.g. 20"
        style={error ? styles.fieldError : null}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </AdminChrome>
  );
}

function createChangeOvers(modal: boolean) {
  return forwardRef<ScoringSheetHandle, ChangeOversDialogProps>(function ChangeOversDialog(
    { currentOvers, legalBalls, onOpen, onCancel, onConfirm },
    ref,
  ): ReactElement {
    const [value, setValue] = useState('');
    const resetLocal = useCallback(() => {
      setValue(currentOvers != null ? String(currentOvers) : '');
    }, [currentOvers]);
    const { dialog, render } = useAdminPresentation(modal, { onOpen, onCancel, resetLocal });
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    const { overs } = validateOvers(value, legalBalls);
    return render(
      <ChangeOversContent
        dialog={dialog}
        modal={modal}
        legalBalls={legalBalls}
        value={value}
        onChangeValue={setValue}
        onConfirm={onConfirm}
      />,
      () => {
        if (overs != null) dialog.closeThen(() => onConfirm(overs));
      },
    );
  });
}

export const ChangeOversSheet = createChangeOvers(false);
export const ChangeOversModal = createChangeOvers(true);

// ——— Visibility-driven notices (centred on both platforms) ———

function useAutoClose(visible: boolean, onClose: () => void, ms: number): void {
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onClose, ms);
    return () => clearTimeout(timer);
  }, [visible, onClose, ms]);
}

function NoticeModal({
  visible,
  title,
  onClose,
  footer,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <HostedModal
      open={visible}
      onRequestClose={onClose}
      onSubmit={onClose}
      content={
        <>
          <DialogHeader title={title} onClose={onClose} />
          <View style={styles.body}>{children}</View>
          <View style={styles.footer}>{footer}</View>
        </>
      }
    />
  );
}

const SCORING_NOT_ALLOWED_AUTO_DISMISS_MS = 5000;

export interface ScoringNotAllowedDialogProps {
  visible: boolean;
  message: string;
  onClose: () => void;
}

export function ScoringNotAllowedContent({ message }: { message: string }): ReactElement {
  return <Text className="font-sans text-sm text-on-surface">{message}</Text>;
}

/** Shown when a scoring write or picker is blocked because the match is no longer live. */
export function ScoringNotAllowedDialog({
  visible,
  message,
  onClose,
}: ScoringNotAllowedDialogProps): ReactElement {
  useAutoClose(visible, onClose, SCORING_NOT_ALLOWED_AUTO_DISMISS_MS);
  return (
    <Dialog
      visible={visible}
      title="Scoring unavailable"
      onClose={onClose}
      footer={<Button label="Cancel" variant="tertiary" onPress={onClose} className="" />}
    >
      <ScoringNotAllowedContent message={message} />
    </Dialog>
  );
}

export function ScoringNotAllowedModal({
  visible,
  message,
  onClose,
}: ScoringNotAllowedDialogProps): ReactElement {
  useAutoClose(visible, onClose, SCORING_NOT_ALLOWED_AUTO_DISMISS_MS);
  return (
    <NoticeModal
      visible={visible}
      title="Scoring unavailable"
      onClose={onClose}
      footer={<Button label="Cancel" variant="tertiary" onPress={onClose} className="w-full" />}
    >
      <ScoringNotAllowedContent message={message} />
    </NoticeModal>
  );
}

const SCORER_REVOKED_REDIRECT_MS = 5000;

export interface ScorerRevokedDialogProps {
  visible: boolean;
  reason?: ScorerRevokedReasonType;
  onDismiss: () => void;
}

function revokeMessage(reason: ScorerRevokedReasonType | undefined): string {
  if (reason === ScorerRevokedReason.Cancelled) {
    return SCORER_REVOKED_MATCH_CANCELLED_MESSAGE;
  }
  return SCORER_REVOKED_MID_MATCH_MESSAGE;
}

export function ScorerRevokedContent({
  reason,
}: {
  reason?: ScorerRevokedReasonType;
}): ReactElement {
  return (
    <>
      <Text className="font-sans text-sm text-on-surface-variant">{revokeMessage(reason)}</Text>
      <Text className="font-sans text-xs text-on-surface-variant">
        Returning to your dashboard in a few seconds…
      </Text>
    </>
  );
}

/** Shown when a scorer loses access mid-match (swap or cancellation). */
export function ScorerRevokedDialog({
  visible,
  reason,
  onDismiss,
}: ScorerRevokedDialogProps): ReactElement {
  useAutoClose(visible, onDismiss, SCORER_REVOKED_REDIRECT_MS);
  return (
    <Dialog
      visible={visible}
      title="Scoring access revoked"
      onClose={onDismiss}
      footer={<Button label="Go to Dashboard" onPress={onDismiss} />}
    >
      <ScorerRevokedContent reason={reason} />
    </Dialog>
  );
}

export function ScorerRevokedModal({
  visible,
  reason,
  onDismiss,
}: ScorerRevokedDialogProps): ReactElement {
  useAutoClose(visible, onDismiss, SCORER_REVOKED_REDIRECT_MS);
  return (
    <NoticeModal
      visible={visible}
      title="Scoring access revoked"
      onClose={onDismiss}
      footer={<Button label="Go to Dashboard" onPress={onDismiss} className="w-full" />}
    >
      <ScorerRevokedContent reason={reason} />
    </NoticeModal>
  );
}

const styles = StyleSheet.create({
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
  footerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  footerCell: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: fonts.rn.regular,
    fontSize: 14,
    lineHeight: 18,
    color: SUBTITLE_MUTED,
  },
  field: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: OPTION_BORDER,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.rn.regular,
    fontSize: 15,
    color: NAVY,
    backgroundColor: '#FFFFFF',
  },
  fieldError: {
    borderColor: '#B05611',
  },
  errorText: {
    fontFamily: fonts.rn.regular,
    fontSize: 13,
    lineHeight: 18,
    color: '#B05611',
  },
});

import {
  openConfirmSheet,
} from '../components/ui/ConfirmSheetProvider';
import type { ConfirmSheetVariant } from '../components/ui/ConfirmSheet';

export interface ConfirmActionAlertOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ConfirmSheetVariant;
  onConfirm: () => void | Promise<void>;
}

/** Confirmation — shared ConfirmSheet (Cancel + confirm). */
export function confirmActionAlert({
  title,
  message,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'primary',
  onConfirm,
}: ConfirmActionAlertOptions): void {
  openConfirmSheet({
    title,
    message,
    confirmLabel,
    cancelLabel,
    confirmVariant,
    onConfirm,
  });
}

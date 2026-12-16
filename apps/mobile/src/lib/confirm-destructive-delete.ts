import { openConfirmSheet } from '../components/ui/ConfirmSheetProvider';

export interface ConfirmDestructiveDeleteOptions {
  title: string;
  message: string;
  onConfirm: () => void | Promise<void>;
}

/**
 * Destructive delete confirmation — shared ConfirmSheet (Cancel + red Delete).
 * Requires ConfirmSheetProvider under BottomSheetModalProvider.
 */
export function confirmDestructiveDeleteAlert({
  title,
  message,
  onConfirm,
}: ConfirmDestructiveDeleteOptions): void {
  openConfirmSheet({
    title,
    message,
    confirmLabel: 'Delete',
    confirmVariant: 'destructive',
    onConfirm,
  });
}

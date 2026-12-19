import { fonts, radius } from '@acc/theme';
import { AppBottomSheet, Button, Text } from '@acc/ui';
import * as Haptics from 'expo-haptics';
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
import { StyleSheet, View } from 'react-native';

import {
  COMPACT_OPTION_LABEL,
  COMPACT_OPTION_STYLE,
  DialogHeader,
  NAVY,
  SELECT_HOLD_MS,
  styles as chrome,
  type DialogHandle,
  type DialogSurface,
} from '../dialog/chrome';
import { HostedModal, useModalSurface } from '../dialog/modal';
import { useSheetSurface } from '../dialog/sheet';

const DEFAULT_COLUMNS = 3;

export type ExtrasSheetHandle = DialogHandle;

export interface ExtrasSheetOption<T extends string | number = string | number> {
  label: string;
  value: T;
  /** Default tertiary; use destructive for irreversible actions (e.g. End Innings). */
  variant?: 'tertiary' | 'destructive';
}

/** Layout + copy of an option grid dialog (no callbacks). */
export interface ExtrasLayout<T extends string | number = string | number> {
  title: string;
  /** One muted line under the title (same chrome as Short Run / Wicket). */
  subtitle?: string;
  options: readonly ExtrasSheetOption<T>[];
  /** Immediate flash-then-record (default), or select + pinned confirm footer. */
  selectionMode?: 'immediate' | 'confirm';
  confirmLabel?: string;
  /** Placed above the option grid (e.g. SegmentedTabs). */
  headerSlot?: ReactNode;
  columns?: number;
  /**
   * When option count % columns === 1, the last option spans the full row
   * instead of leaving an empty equal-width slot.
   */
  oddLastFullWidth?: boolean;
  /** Allow labels to wrap (up to 2 lines); buttons grow past 44px min height. */
  wrapLabels?: boolean;
}

export interface ExtrasSheetProps<
  T extends string | number = string | number,
> extends ExtrasLayout<T> {
  onSelect: (value: T) => void;
  onCancel: () => void;
  onOpen?: () => void;
  /** When this changes (e.g. No Ball tab), clear the orange selection. */
  selectionKey?: string | number;
}

type ExtrasValue = string | number;
type ExtrasDialogProps = ExtrasSheetProps<ExtrasValue>;

type GridRow<T> = {
  cells: (T | null)[];
  key: string;
  /** Single option that should span the full row width. */
  fullWidth?: boolean;
};

function chunkRows<T>(
  items: readonly T[],
  columns: number,
  oddLastFullWidth: boolean,
): GridRow<T>[] {
  const rows: GridRow<T>[] = [];
  const trailingFull = oddLastFullWidth && items.length > 0 && items.length % columns === 1;
  const gridItems = trailingFull ? items.slice(0, -1) : items;

  for (let i = 0; i < gridItems.length; i += columns) {
    const slice = gridItems.slice(i, i + columns);
    const cells: (T | null)[] = [...slice];
    while (cells.length < columns) {
      cells.push(null);
    }
    rows.push({ cells, key: `row-${i}` });
  }

  if (trailingFull) {
    rows.push({
      cells: [items[items.length - 1]!],
      key: `row-full-${items.length - 1}`,
      fullWidth: true,
    });
  }

  return rows;
}

function OptionButton({
  label,
  selected,
  onPress,
  variant = 'tertiary',
  wrapLabels,
  fullWidth,
  compact,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  variant?: 'tertiary' | 'destructive';
  wrapLabels?: boolean;
  fullWidth?: boolean;
  compact: boolean;
}): ReactElement {
  const destructive = variant === 'destructive';
  const active = selected || destructive;
  const resolvedVariant = destructive ? 'destructive' : selected ? 'primary' : 'tertiary';
  const labelColor = resolvedVariant === 'tertiary' && !selected ? NAVY : '#FFFFFF';

  const widthClass = fullWidth ? 'w-full' : 'flex-1';
  // h-auto after Button's internal h-[44px] so wrapped labels can grow.
  const sizeClass = wrapLabels && !compact ? `${widthClass} h-auto min-h-[44px]` : widthClass;

  return (
    <Button
      variant={resolvedVariant}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      className={sizeClass}
      style={
        compact
          ? COMPACT_OPTION_STYLE
          : [
              wrapLabels ? styles.optionButtonWrap : styles.optionButton,
              fullWidth ? styles.optionButtonFull : null,
              !active ? chrome.optionIdle : null,
            ]
      }
    >
      <Text
        style={
          compact
            ? [COMPACT_OPTION_LABEL, { zIndex: 1, color: labelColor, textAlign: 'center' }]
            : {
                zIndex: 1,
                fontFamily: fonts.rn.semibold,
                fontSize: 15,
                lineHeight: 20,
                color: labelColor,
                textAlign: 'center',
              }
        }
        {...(wrapLabels && !compact ? { numberOfLines: 2 } : { numberOfLines: 1 })}
      >
        {label}
      </Text>
    </Button>
  );
}

/** Option-grid dialog state: flash-then-record or select-then-confirm, cancel vs pick on close. */
export function useExtrasDialog(props: ExtrasDialogProps, surface: DialogSurface) {
  const { onSelect, onCancel, onOpen, selectionMode = 'immediate', selectionKey } = props;
  const skipCancelOnDismissRef = useRef(false);
  const pendingRef = useRef<ExtrasValue | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selected, setSelected] = useState<ExtrasValue | null>(null);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current != null) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const resetLocal = useCallback(() => {
    clearAdvanceTimer();
    pendingRef.current = null;
    setSelected(null);
  }, [clearAdvanceTimer]);

  const prevSelectionKeyRef = useRef(selectionKey);
  useEffect(() => {
    if (prevSelectionKeyRef.current === selectionKey) return;
    prevSelectionKeyRef.current = selectionKey;
    resetLocal();
  }, [resetLocal, selectionKey]);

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

  const handleDismissed = useCallback(() => {
    clearAdvanceTimer();
    const pending = pendingRef.current;
    pendingRef.current = null;
    setSelected(null);
    if (pending != null && selectionMode === 'immediate') {
      onSelect(pending);
      return;
    }
    if (!skipCancelOnDismissRef.current) {
      onCancel();
    }
    skipCancelOnDismissRef.current = false;
  }, [clearAdvanceTimer, onCancel, onSelect, selectionMode]);

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    resetLocal();
    surface.hide();
    onCancel();
  }, [onCancel, resetLocal, surface]);

  const handlePick = useCallback(
    (value: ExtrasValue) => {
      clearAdvanceTimer();
      setSelected(value);
      if (selectionMode === 'confirm') {
        pendingRef.current = null;
        return;
      }
      pendingRef.current = value;
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        surface.hide();
      }, SELECT_HOLD_MS);
    },
    [clearAdvanceTimer, selectionMode, surface],
  );

  const handleConfirm = useCallback(() => {
    if (selected == null) return;
    skipCancelOnDismissRef.current = true;
    const value = selected;
    resetLocal();
    surface.hide();
    onSelect(value);
  }, [onSelect, resetLocal, selected, surface]);

  return { handle, handleDismissed, handleClose, handlePick, handleConfirm, selected };
}

export type ExtrasDialogController = ReturnType<typeof useExtrasDialog>;

/** Header + option grid (+ confirm footer) for an option-grid dialog. */
export function ExtrasContent({
  dialog,
  compact,
  title,
  subtitle,
  options,
  selectionMode = 'immediate',
  confirmLabel = 'Confirm',
  headerSlot,
  columns = DEFAULT_COLUMNS,
  oddLastFullWidth = false,
  wrapLabels = false,
}: ExtrasLayout<ExtrasValue> & {
  dialog: ExtrasDialogController;
  /** Cockpit modal: 36px buttons. */
  compact: boolean;
}): ReactElement {
  const rows = useMemo(
    () => chunkRows(options, columns, oddLastFullWidth),
    [columns, oddLastFullWidth, options],
  );
  return (
    <>
      <DialogHeader title={title} subtitle={subtitle} onClose={dialog.handleClose} />

      <View style={styles.body}>
        {headerSlot ? <View style={styles.headerSlot}>{headerSlot}</View> : null}
        <View style={compact ? styles.gridCompact : styles.grid}>
          {rows.map((row) => (
            <View
              key={row.key}
              style={[
                compact ? styles.gridRowCompact : styles.gridRow,
                wrapLabels && !compact ? styles.gridRowStretch : null,
              ]}
            >
              {row.cells.map((option, index) =>
                option == null ? (
                  <View key={`spacer-${index}`} style={styles.optionSpacer} />
                ) : (
                  <OptionButton
                    key={String(option.value)}
                    label={option.label}
                    selected={dialog.selected === option.value}
                    variant={option.variant}
                    wrapLabels={wrapLabels}
                    fullWidth={row.fullWidth === true}
                    compact={compact}
                    onPress={() => dialog.handlePick(option.value)}
                  />
                ),
              )}
            </View>
          ))}
        </View>

        {selectionMode === 'confirm' ? (
          <View style={styles.confirmFooter}>
            <Button
              label={confirmLabel}
              variant="primary"
              onPress={dialog.handleConfirm}
              disabled={dialog.selected == null}
              className="w-full"
            />
          </View>
        ) : null}
      </View>
    </>
  );
}

/**
 * Shared extras / keypad option sheet — same chrome as Wicket + Wide
 * (AppBottomSheet, header + ✕, 3-col equal tiles, dynamic height).
 */
export const ExtrasSheet = forwardRef<ExtrasSheetHandle, ExtrasDialogProps>(
  function ExtrasSheet(props, ref): ReactElement {
    const { sheetRef, surface } = useSheetSurface();
    const dialog = useExtrasDialog(props, surface);
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    return (
      <AppBottomSheet
        ref={sheetRef}
        hapticOnPresent
        enableContentPanningGesture={false}
        onDismiss={dialog.handleDismissed}
      >
        <ExtrasContent {...props} dialog={dialog} compact={false} />
      </AppBottomSheet>
    );
  },
);

/** Cockpit option-grid modal: compact 36px buttons; Enter confirms in confirm mode. */
export const ExtrasModal = forwardRef<ExtrasSheetHandle, ExtrasDialogProps>(
  function ExtrasModal(props, ref): ReactElement {
    const { open, surface, onHiddenRef } = useModalSurface();
    const dialog = useExtrasDialog(props, surface);
    useLayoutEffect(() => {
      onHiddenRef.current = dialog.handleDismissed;
    });
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    return (
      <HostedModal
        open={open}
        onRequestClose={dialog.handleClose}
        onSubmit={props.selectionMode === 'confirm' ? dialog.handleConfirm : undefined}
        content={<ExtrasContent {...props} dialog={dialog} compact />}
      />
    );
  },
);

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerSlot: {
    marginBottom: 16,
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
  gridRowStretch: {
    alignItems: 'stretch',
  },
  optionButton: {
    flex: 1,
    height: 44,
    minHeight: 44,
    maxHeight: 44,
    borderRadius: radius,
  },
  optionButtonWrap: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 10,
    borderRadius: radius,
  },
  optionButtonFull: {
    alignSelf: 'stretch',
  },
  optionSpacer: {
    flex: 1,
  },
  confirmFooter: {
    marginTop: 16,
    paddingTop: 4,
  },
});

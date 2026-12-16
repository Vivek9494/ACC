import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const OPTION_BORDER = '#DCEBEE';
const SUBTITLE_MUTED = '#4F7393';
const SELECT_HOLD_MS = 120;
const DEFAULT_COLUMNS = 3;

export interface ExtrasSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface ExtrasSheetOption<T extends string | number = string | number> {
  label: string;
  value: T;
  /** Default tertiary; use destructive for irreversible actions (e.g. End Innings). */
  variant?: 'tertiary' | 'destructive';
}

export interface ExtrasSheetProps<T extends string | number = string | number> {
  title: string;
  /** One muted line under the title (same chrome as Short Run / Wicket). */
  subtitle?: string;
  options: readonly ExtrasSheetOption<T>[];
  onSelect: (value: T) => void;
  onCancel: () => void;
  onOpen?: () => void;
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
  /** When this changes (e.g. No Ball tab), clear the orange selection. */
  selectionKey?: string | number;
}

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
  const trailingFull =
    oddLastFullWidth && items.length > 0 && items.length % columns === 1;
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
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  variant?: 'tertiary' | 'destructive';
  wrapLabels?: boolean;
  fullWidth?: boolean;
}): ReactElement {
  const destructive = variant === 'destructive';
  const active = selected || destructive;
  const resolvedVariant = destructive
    ? 'destructive'
    : selected
      ? 'primary'
      : 'tertiary';
  const labelColor =
    resolvedVariant === 'tertiary' && !selected ? NAVY : '#FFFFFF';

  const widthClass = fullWidth ? 'w-full' : 'flex-1';
  // h-auto after Button's internal h-[44px] so wrapped labels can grow.
  const sizeClass = wrapLabels ? `${widthClass} h-auto min-h-[44px]` : widthClass;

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
      style={[
        wrapLabels ? styles.optionButtonWrap : styles.optionButton,
        fullWidth ? styles.optionButtonFull : null,
        !active ? styles.optionButtonIdle : null,
      ]}
    >
      <Text
        style={{
          zIndex: 1,
          fontFamily: 'Montserrat_600SemiBold',
          fontSize: 15,
          lineHeight: 20,
          color: labelColor,
          textAlign: 'center',
        }}
        {...(wrapLabels ? { numberOfLines: 2 } : { numberOfLines: 1 })}
      >
        {label}
      </Text>
    </Button>
  );
}

type ExtrasValue = string | number;
type ExtrasSheetComponentProps = ExtrasSheetProps<ExtrasValue>;

/**
 * Shared extras / keypad option sheet — same chrome as Wicket + Wide
 * (AppBottomSheet, header + ✕, 3-col equal tiles, dynamic height).
 */
export const ExtrasSheet = forwardRef<ExtrasSheetHandle, ExtrasSheetComponentProps>(
  function ExtrasSheet(
    {
      title,
      subtitle,
      options,
      onSelect,
      onCancel,
      onOpen,
      selectionMode = 'immediate',
      confirmLabel = 'Confirm',
      headerSlot,
      columns = DEFAULT_COLUMNS,
      oddLastFullWidth = false,
      wrapLabels = false,
      selectionKey,
    },
    ref,
  ): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipCancelOnDismissRef = useRef(false);
  const pendingRef = useRef<ExtrasValue | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selected, setSelected] = useState<ExtrasValue | null>(null);

  const rows = useMemo(
    () => chunkRows(options, columns, oddLastFullWidth),
    [columns, oddLastFullWidth, options],
  );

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

  useImperativeHandle(
    ref,
    () => ({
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
    }),
    [onOpen, resetLocal],
  );

  const handleDismiss = useCallback(() => {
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
    sheetRef.current?.dismiss();
    onCancel();
  }, [onCancel, resetLocal]);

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
        sheetRef.current?.dismiss();
      }, SELECT_HOLD_MS);
    },
    [clearAdvanceTimer, selectionMode],
  );

  const handleConfirm = useCallback(() => {
    if (selected == null) return;
    skipCancelOnDismissRef.current = true;
    const value = selected;
    resetLocal();
    sheetRef.current?.dismiss();
    onSelect(value);
  }, [onSelect, resetLocal, selected]);

  return (
    <AppBottomSheet
      ref={sheetRef}
      hapticOnPresent
      enableContentPanningGesture={false}
      onDismiss={handleDismiss}
    >
      <View style={[styles.header, { paddingHorizontal: 20 }]}>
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
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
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

      <View style={styles.body}>
        {headerSlot ? <View style={styles.headerSlot}>{headerSlot}</View> : null}
        <View style={styles.grid}>
          {rows.map((row) => (
            <View
              key={row.key}
              style={[styles.gridRow, wrapLabels ? styles.gridRowStretch : null]}
            >
              {row.cells.map((option, index) =>
                option == null ? (
                  <View key={`spacer-${index}`} style={styles.optionSpacer} />
                ) : (
                  <OptionButton
                    key={String(option.value)}
                    label={option.label}
                    selected={selected === option.value}
                    variant={option.variant}
                    wrapLabels={wrapLabels}
                    fullWidth={row.fullWidth === true}
                    onPress={() => handlePick(option.value)}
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
              onPress={handleConfirm}
              disabled={selected == null}
              className="w-full"
            />
          </View>
        ) : null}
      </View>
    </AppBottomSheet>
  );
},
);

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  optionButtonIdle: {
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  optionSpacer: {
    flex: 1,
  },
  confirmFooter: {
    marginTop: 16,
    paddingTop: 4,
  },
});

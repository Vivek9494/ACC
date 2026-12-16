import { useBottomSheetModalInternal } from '@gorhom/bottom-sheet';
import { Portal } from '@gorhom/portal';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState, type ComponentProps } from 'react';
import { colors } from '@/theme/colors';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text as RNText,
  View,
  type LayoutRectangle,
} from 'react-native';

import { openAfterMenuClose } from '../../lib/open-after-menu-close';
import { WHITE_ICON_SHADOW } from './AccentGradientFill';
import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { Text } from './Text';

const MENU_WIDTH = 220;
const MENU_GAP = 8;

/** Pencil with emoji presentation (U+270F U+FE0F). */
const EDIT_EMOJI = '✏️';
/** Wastebasket with emoji presentation (U+1F5D1 U+FE0F). */
const DELETE_EMOJI = '🗑️';
/** Shield with emoji presentation (U+1F6E1 U+FE0F). */
const SHIELD_EMOJI = '🛡️';

const EDIT_LABEL_COLOR = '#01406D';
const DESTRUCTIVE_LABEL_COLOR = '#E5484D';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface OverflowMenuAction {
  key: string;
  label: string;
  /** Leading icon / emoji; omit for text-only rows. */
  icon?: IoniconName;
  /** Literal emoji (e.g. 🛡️); wins over {@link icon} mapping when set. */
  emoji?: string;
  onPress: () => void;
  /** Renders label in navy (e.g. Edit). */
  secondary?: boolean;
  /** Renders label in destructive red (e.g. Delete). */
  destructive?: boolean;
}

interface OverflowMenuProps {
  actions: OverflowMenuAction[];
  accessibilityLabel?: string;
  /** Ellipsis icon color; defaults to muted text. */
  iconColor?: string;
  /**
   * `default` — 40px control with white icon shadow.
   * `plain` — icon only, no border/circle/shadow (Teams cards).
   */
  triggerVariant?: 'default' | 'plain';
  /** Defaults to vertical ellipsis. */
  triggerIcon?: IoniconName;
}

function emojiForIcon(icon: IoniconName): string | null {
  if (icon === 'pencil' || icon === 'create-outline' || icon === 'create') {
    return EDIT_EMOJI;
  }
  if (icon === 'trash-outline' || icon === 'trash') {
    return DELETE_EMOJI;
  }
  if (icon === 'shield-checkmark-outline' || icon === 'shield-outline') {
    return SHIELD_EMOJI;
  }
  return null;
}

function MenuItem({
  label,
  icon,
  emoji: emojiProp,
  onPress,
  secondary = false,
  destructive = false,
}: {
  label: string;
  icon?: IoniconName;
  emoji?: string;
  onPress: () => void;
  secondary?: boolean;
  destructive?: boolean;
}): React.ReactElement {
  const emoji = emojiProp ?? (icon ? emojiForIcon(icon) : null);
  const isEdit = secondary || emoji === EDIT_EMOJI;
  const isDelete = destructive || emoji === DELETE_EMOJI;
  const ioniconColor = isDelete
    ? DESTRUCTIVE_LABEL_COLOR
    : isEdit
      ? EDIT_LABEL_COLOR
      : colors.textMuted;
  const textColor = isDelete
    ? DESTRUCTIVE_LABEL_COLOR
    : isEdit
      ? EDIT_LABEL_COLOR
      : undefined;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.item}
    >
      {emoji ? (
        <View style={styles.emojiBox} accessible={false} importantForAccessibility="no">
          <RNText style={styles.emoji} accessible={false}>
            {emoji}
          </RNText>
        </View>
      ) : icon ? (
        <View style={styles.emojiBox}>
          <Ionicons name={icon} size={18} color={ioniconColor} />
        </View>
      ) : null}
      <Text
        variant="secondary"
        className="font-sans text-on-surface"
        style={textColor ? { color: textColor } : undefined}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Anchored ellipsis menu via @gorhom/portal (same host as BottomSheetModal).
 * Never uses RN Modal — avoids iOS blocking sheet present during modal dismiss.
 */
export function OverflowMenu({
  actions,
  accessibilityLabel = 'More options',
  iconColor = colors.textMuted,
  triggerVariant = 'default',
  triggerIcon = 'ellipsis-vertical',
}: OverflowMenuProps): React.ReactElement | null {
  const anchorRef = useRef<View>(null);
  const pendingCancelRef = useRef<(() => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [menuLayout, setMenuLayout] = useState<LayoutRectangle | null>(null);
  const plain = triggerVariant === 'plain';
  const { hostName: portalHostName } = useBottomSheetModalInternal();

  const clearPending = useCallback(() => {
    pendingCancelRef.current?.();
    pendingCancelRef.current = null;
  }, []);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const openMenu = useCallback(() => {
    clearPending();
    anchorRef.current?.measureInWindow((x, y, width, height) => {
      const windowWidth = Dimensions.get('window').width;
      setMenuLayout({
        x: Math.max(16, Math.min(x + width - MENU_WIDTH, windowWidth - MENU_WIDTH - 16)),
        y: y + height + MENU_GAP,
        width: MENU_WIDTH,
        height: 0,
      });
      setOpen(true);
    });
  }, [clearPending]);

  /** Unmount portal menu, then run action on the next frames so a sheet can present. */
  const runAfterClose = useCallback(
    (action: () => void) => {
      clearPending();
      close();
      const { cancel } = openAfterMenuClose(action);
      pendingCancelRef.current = cancel;
    },
    [clearPending, close],
  );

  if (actions.length === 0) {
    return null;
  }

  return (
    <>
      <View ref={anchorRef} collapsable={false}>
        <Pressable
          onPress={openMenu}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          className={
            plain
              ? 'h-[44px] w-[44px] items-center justify-center'
              : 'h-10 w-10 items-center justify-center rounded-control border border-[#DCEBEE] bg-white'
          }
          style={plain ? undefined : WHITE_ICON_SHADOW}
        >
          <Ionicons
            name={triggerIcon}
            size={18}
            color={iconColor === colors.textMuted ? '#01406D' : iconColor}
          />
        </Pressable>
      </View>

      {open && menuLayout ? (
        <Portal hostName={portalHostName}>
          <View style={styles.layer} pointerEvents="box-none">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                clearPending();
                close();
              }}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            />
            <View
              className="absolute rounded-control border border-separator bg-surface py-2"
              style={[
                INPUT_SHADOW_STYLE,
                {
                  top: menuLayout.y,
                  left: menuLayout.x,
                  width: menuLayout.width,
                },
              ]}
            >
              {actions.map((action, index) => (
                <View key={action.key}>
                  {index > 0 ? <View className="mx-4 h-px bg-separator" /> : null}
                  <MenuItem
                    label={action.label}
                    icon={action.icon}
                    emoji={action.emoji}
                    secondary={action.secondary}
                    destructive={action.destructive}
                    onPress={() => runAfterClose(action.onPress)}
                  />
                </View>
              ))}
            </View>
          </View>
        </Portal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100000,
    elevation: 100000,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emojiBox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 18,
    lineHeight: 22,
    textAlign: 'center',
  },
});

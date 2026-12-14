import { Ionicons } from '@expo/vector-icons';
import { useCallback, useRef, useState, type ComponentProps } from 'react';
import { colors } from '@/theme/colors';
import {
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text as RNText,
  View,
  type LayoutRectangle,
} from 'react-native';

import { WHITE_ICON_SHADOW } from './AccentGradientFill';
import { INPUT_SHADOW_STYLE } from './fieldStyles';
import { Text } from './Text';

const MENU_WIDTH = 220;
const MENU_GAP = 8;

/** Pencil with emoji presentation (U+270F U+FE0F). */
const EDIT_EMOJI = '✏️';
/** Wastebasket with emoji presentation (U+1F5D1 U+FE0F). */
const DELETE_EMOJI = '🗑️';

const EDIT_LABEL_COLOR = '#01406D';
const DESTRUCTIVE_LABEL_COLOR = '#E5484D';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface OverflowMenuAction {
  key: string;
  label: string;
  /** Leading icon / emoji; omit for text-only rows. */
  icon?: IoniconName;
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
  return null;
}

function MenuItem({
  label,
  icon,
  onPress,
  secondary = false,
  destructive = false,
}: {
  label: string;
  icon?: IoniconName;
  onPress: () => void;
  secondary?: boolean;
  destructive?: boolean;
}): React.ReactElement {
  const emoji = icon ? emojiForIcon(icon) : null;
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
      {icon ? (
        emoji ? (
          <View style={styles.emojiBox} accessible={false} importantForAccessibility="no">
            <RNText style={styles.emoji} accessible={false}>
              {emoji}
            </RNText>
          </View>
        ) : (
          <View style={styles.emojiBox}>
            <Ionicons name={icon} size={18} color={ioniconColor} />
          </View>
        )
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

/** Anchored ellipsis menu — same visual pattern as ProfileMenu. */
export function OverflowMenu({
  actions,
  accessibilityLabel = 'More options',
  iconColor = colors.textMuted,
  triggerVariant = 'default',
  triggerIcon = 'ellipsis-vertical',
}: OverflowMenuProps): React.ReactElement | null {
  const anchorRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [menuLayout, setMenuLayout] = useState<LayoutRectangle | null>(null);
  const plain = triggerVariant === 'plain';

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const openMenu = useCallback(() => {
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
  }, []);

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
              ? 'h-9 w-9 items-center justify-center'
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

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View className="flex-1">
          <Pressable
            className="absolute inset-0"
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
          {menuLayout ? (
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
                    secondary={action.secondary}
                    destructive={action.destructive}
                    onPress={() => {
                      close();
                      action.onPress();
                    }}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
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

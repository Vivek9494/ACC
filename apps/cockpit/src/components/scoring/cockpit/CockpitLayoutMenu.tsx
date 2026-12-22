import { Ionicons } from '@expo/vector-icons';
import { colors } from '@acc/theme';
import { Text, FIELD_ORANGE, WHITE_ICON_SHADOW } from '@acc/ui';
import { useRef, useState } from 'react';
import { Modal, Pressable, View, type View as RNView } from 'react-native';

import { COCKPIT_CARDS, type CockpitLayoutControls } from './cockpit-layout';
import type { MenuItem } from './cockpit-menu-items';

/** react-native-web forwards it to the DOM; RN's prop types don't list it. */
const HAS_POPUP = { 'aria-haspopup': 'menu' } as const;

const ITEM_CLASS =
  'flex-row items-center gap-3 rounded-control px-3 py-2.5 active:bg-primary-50 web:hover:bg-primary-50 web:focus:bg-primary-50';

/** Header actions mirrored in the menu; null hides the entry (no overlays / match yet). */
export interface CockpitMenuActions {
  matches: MenuItem[] | null;
  overlay: MenuItem[] | null;
  onOpenObsSettings: (() => void) | null;
  onOpenSettings: () => void;
}

type Panel = 'root' | 'matches' | 'overlay' | 'view';

function SubmenuTrigger({ label, onPress }: { label: string; onPress: () => void }): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      className={ITEM_CLASS}
      accessibilityRole="menuitem"
      aria-expanded={false}
      {...HAS_POPUP}
    >
      <Text className="flex-1 font-sans text-base text-text">{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

function ActionItem({
  label,
  onPress,
  destructive,
  checked,
  icon,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  checked?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
}): React.ReactElement {
  return (
    <Pressable onPress={onPress} className={ITEM_CLASS} accessibilityRole="menuitem">
      {icon ? <Ionicons name={icon} size={16} color={colors.textMuted} /> : null}
      <Text className={`flex-1 font-sans text-base ${destructive ? 'text-error' : 'text-text'}`}>
        {label}
      </Text>
      {checked ? <Ionicons name="checkmark" size={18} color={FIELD_ORANGE} /> : null}
    </Pressable>
  );
}

/** Hamburger beside the back arrow: header actions, View (card checkboxes), Logout. */
export function CockpitLayoutMenu({
  layout,
  actions,
  onLogout,
}: {
  layout: CockpitLayoutControls;
  actions: CockpitMenuActions;
  onLogout: () => void;
}): React.ReactElement {
  const triggerRef = useRef<RNView>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [panel, setPanel] = useState<Panel>('root');

  function open(): void {
    triggerRef.current?.measureInWindow((x, y, _w, height) => {
      setPanel('root');
      setAnchor({ x, y: y + height + 4 });
    });
  }

  function close(): void {
    setAnchor(null);
  }

  /** Close first, then act (actions may open a modal or alert). */
  function run(action: () => void): () => void {
    return () => {
      close();
      action();
    };
  }

  const subItems = panel === 'matches' ? actions.matches : panel === 'overlay' ? actions.overlay : null;
  const panelTitle = panel === 'matches' ? 'Matches' : panel === 'overlay' ? 'Overlay' : 'View';

  return (
    <>
      <View ref={triggerRef} collapsable={false}>
        <Pressable
          onPress={open}
          className="h-10 w-10 shrink-0 items-center justify-center rounded-control active:bg-press"
          accessibilityRole="button"
          accessibilityLabel="Cockpit menu"
          aria-expanded={anchor != null}
          {...HAS_POPUP}
        >
          <View
            className="h-10 w-10 items-center justify-center rounded-control border border-border bg-white"
            style={WHITE_ICON_SHADOW}
          >
            <Ionicons name="menu" size={18} color={colors.text} />
          </View>
        </Pressable>
      </View>
      <Modal visible={anchor != null} transparent animationType="fade" onRequestClose={close}>
        <View className="flex-1">
          <Pressable className="absolute inset-0" onPress={close} accessibilityLabel="Close menu" />
          {anchor ? (
            <View
              className="absolute min-w-[240px] overflow-hidden rounded-control border border-outline-variant bg-surface p-1"
              style={{
                top: anchor.y,
                left: anchor.x,
                shadowColor: '#000',
                shadowOpacity: 0.12,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              }}
              accessibilityRole="menu"
            >
              {panel === 'root' ? (
                <>
                  {actions.matches ? (
                    <SubmenuTrigger label="Matches" onPress={() => setPanel('matches')} />
                  ) : null}
                  {actions.overlay ? (
                    <SubmenuTrigger label="Overlay" onPress={() => setPanel('overlay')} />
                  ) : null}
                  {actions.onOpenObsSettings ? (
                    <ActionItem label="OBS Settings" onPress={run(actions.onOpenObsSettings)} />
                  ) : null}
                  <ActionItem label="Settings" onPress={run(actions.onOpenSettings)} />
                  <SubmenuTrigger label="View" onPress={() => setPanel('view')} />
                  <View className="my-1 h-px bg-outline-variant" />
                  <ActionItem label="Logout" destructive onPress={run(onLogout)} />
                </>
              ) : (
                <>
                  <Pressable
                    onPress={() => setPanel('root')}
                    className={`${ITEM_CLASS} border-b border-outline-variant`}
                    accessibilityRole="button"
                    accessibilityLabel="Back to menu"
                  >
                    <Ionicons name="chevron-back" size={16} color={colors.textMuted} />
                    <Text className="font-sans-semibold text-base text-text">{panelTitle}</Text>
                  </Pressable>
                  {subItems?.map((item) => (
                    <ActionItem
                      key={item.key}
                      label={item.label}
                      destructive={item.destructive}
                      checked={item.checked}
                      onPress={run(item.onPress)}
                    />
                  ))}
                  {panel === 'view' ? (
                    <>
                      {COCKPIT_CARDS.map((c) => {
                        const available = layout.isAvailable(c.id);
                        const visible = layout.isVisible(c.id);
                        return (
                          <Pressable
                            key={c.id}
                            onPress={() => (visible ? layout.hide(c.id) : layout.show(c.id))}
                            disabled={!available}
                            className={`${ITEM_CLASS} ${available ? '' : 'opacity-50'}`}
                            accessibilityRole="checkbox"
                            aria-checked={visible}
                            aria-disabled={!available}
                            accessibilityLabel={c.label}
                          >
                            <Ionicons
                              name={visible ? 'checkbox' : 'square-outline'}
                              size={18}
                              color={visible ? FIELD_ORANGE : colors.textMuted}
                            />
                            <Text className="flex-1 font-sans text-base text-text">{c.label}</Text>
                            {available ? null : (
                              <Text className="font-sans text-caption text-text-muted">
                                Desktop app only
                              </Text>
                            )}
                          </Pressable>
                        );
                      })}
                      <View className="my-1 h-px bg-outline-variant" />
                      <ActionItem label="Reset layout" icon="refresh" onPress={run(layout.reset)} />
                    </>
                  ) : null}
                </>
              )}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

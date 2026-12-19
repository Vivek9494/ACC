import { radius } from '@acc/theme';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { NAVY, type DialogSurface } from './chrome';

const CARD_PAD_TOP = 16;

/** Minimal key event shape (DOM KeyboardEvent on web). */
export interface EnterKeyEvent {
  key: string;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  /** Tag name and ARIA role of the focused element. */
  targetTag: string | null;
  targetRole: string | null;
}

/**
 * Enter confirms the dialog unless a button / link has focus (it presses itself)
 * or the focus is in a multi-line field.
 */
export function enterSubmits(event: EnterKeyEvent): boolean {
  if (event.key !== 'Enter') return false;
  if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return false;
  const tag = event.targetTag?.toUpperCase() ?? null;
  if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A' || tag === 'SELECT') return false;
  return event.targetRole !== 'button' && event.targetRole !== 'link';
}

function useEnterToSubmit(
  active: boolean,
  onSubmitRef: MutableRefObject<(() => void) | undefined>,
): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || !active || typeof window === 'undefined') return;
    function onKeyDown(event: KeyboardEvent): void {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const submit = onSubmitRef.current;
      if (
        !submit ||
        !enterSubmits({
          key: event.key,
          shiftKey: event.shiftKey,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          targetTag: target?.tagName ?? null,
          targetRole: target?.getAttribute('role') ?? null,
        })
      ) {
        return;
      }
      event.preventDefault();
      submit();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onSubmitRef]);
}

/** Taps on the card must not reach the backdrop. */
function swallowPress(event: GestureResponderEvent | undefined): void {
  event?.stopPropagation();
}

export interface ModalShellProps {
  visible: boolean;
  /** ✕-equivalent: Esc, Android back, backdrop tap. */
  onRequestClose: () => void;
  /** Enter (web) — the dialog's primary action, when it has one. */
  onSubmit?: () => void;
  /** Default true. */
  dismissOnBackdrop?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Cockpit dialog chrome: centred card (max-width 560, radius 15) on the navy backdrop.
 * Esc / backdrop close; react-native-web's Modal traps focus. The card is the first
 * tab stop so Enter confirms until the operator tabs onto a specific button.
 */
export function ModalShell({
  visible,
  onRequestClose,
  onSubmit,
  dismissOnBackdrop = true,
  cardStyle,
  children,
}: ModalShellProps): ReactElement {
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  useEnterToSubmit(visible, onSubmitRef);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
      <Pressable
        style={modalStyles.backdrop}
        onPress={dismissOnBackdrop ? onRequestClose : undefined}
        tabIndex={-1}
        accessibilityLabel={dismissOnBackdrop ? 'Dismiss' : undefined}
      >
        <Pressable
          style={[modalStyles.card, cardStyle]}
          onPress={swallowPress}
          tabIndex={0}
          accessibilityViewIsModal
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface HostedEntry {
  content: ReactNode;
  onRequestClose: () => void;
  onSubmit?: () => void;
  dismissOnBackdrop?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
}

interface ModalHostApi {
  set: (id: string, entry: HostedEntry) => void;
  remove: (id: string) => void;
}

const ModalHostContext = createContext<ModalHostApi | null>(null);

/**
 * One cockpit modal for all scoring dialogs. The newest open dialog owns the card,
 * so closing one and opening another in the same update (More → Short Run) swaps
 * the content inside the same modal instead of stacking a second one.
 */
export function ScoringModalHost({ children }: { children: ReactNode }): ReactElement {
  const [entries, setEntries] = useState<readonly (readonly [string, HostedEntry])[]>([]);
  const api = useMemo<ModalHostApi>(
    () => ({
      set: (id, entry) =>
        setEntries((prev) =>
          prev.some(([key]) => key === id)
            ? prev.map((pair) => (pair[0] === id ? ([id, entry] as const) : pair))
            : [...prev, [id, entry] as const],
        ),
      remove: (id) =>
        setEntries((prev) =>
          prev.some(([key]) => key === id) ? prev.filter(([key]) => key !== id) : prev,
        ),
    }),
    [],
  );
  const active = entries.at(-1)?.[1] ?? null;
  // Keep the last card on screen while the modal fades out.
  const lastRef = useRef<HostedEntry | null>(null);
  if (active) lastRef.current = active;
  const shown = active ?? lastRef.current;

  return (
    <ModalHostContext.Provider value={api}>
      {children}
      <ModalShell
        visible={active != null}
        onRequestClose={() => active?.onRequestClose()}
        onSubmit={active?.onSubmit}
        dismissOnBackdrop={active?.dismissOnBackdrop}
        cardStyle={shown?.cardStyle}
      >
        {shown?.content}
      </ModalShell>
    </ModalHostContext.Provider>
  );
}

/** A dialog's modal presentation: rendered in the {@link ScoringModalHost}, or standalone without one. */
export function HostedModal({
  open,
  ...entry
}: HostedEntry & { open: boolean }): ReactElement | null {
  const host = useContext(ModalHostContext);
  const id = useId();
  useLayoutEffect(() => {
    if (!host) return;
    if (open) host.set(id, entry);
    else host.remove(id);
  });
  useLayoutEffect(() => () => host?.remove(id), [host, id]);
  if (host) return null;
  return (
    <ModalShell
      visible={open}
      onRequestClose={entry.onRequestClose}
      onSubmit={entry.onSubmit}
      dismissOnBackdrop={entry.dismissOnBackdrop}
      cardStyle={entry.cardStyle}
    >
      {entry.content}
    </ModalShell>
  );
}

/**
 * Modal surface for a dialog controller. `hide` reports the close synchronously
 * (gorhom reports it from `onDismiss` after the slide-down).
 */
export function useModalSurface(): {
  open: boolean;
  surface: DialogSurface;
  onHiddenRef: MutableRefObject<() => void>;
} {
  const [open, setOpen] = useState(false);
  const onHiddenRef = useRef<() => void>(() => undefined);
  const surface = useMemo<DialogSurface>(
    () => ({
      show: () => setOpen(true),
      hide: () => {
        setOpen(false);
        onHiddenRef.current();
      },
    }),
    [],
  );
  return { open, surface, onHiddenRef };
}

export const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(1, 64, 109, 0.35)',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    overflow: 'hidden',
    paddingTop: CARD_PAD_TOP,
    paddingBottom: 12,
    borderRadius: radius,
    backgroundColor: '#FFFFFF',
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
    outlineWidth: 0,
  },
});

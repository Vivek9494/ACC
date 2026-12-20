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
  /** The focused element is an option that is already selected (`aria-selected="true"`). */
  targetSelected: boolean;
}

/**
 * Enter confirms the dialog unless a button / link has focus (it presses itself)
 * or the focus is in a multi-line field. A focused option that is already selected
 * confirms: the first Enter picks it, the second confirms.
 */
export function enterSubmits(event: EnterKeyEvent): boolean {
  if (event.key !== 'Enter') return false;
  if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return false;
  const tag = event.targetTag?.toUpperCase() ?? null;
  if (tag === 'TEXTAREA' || tag === 'A' || tag === 'SELECT') return false;
  const pressable =
    tag === 'BUTTON' || event.targetRole === 'button' || event.targetRole === 'link';
  return !pressable || event.targetSelected;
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
          targetSelected: target?.getAttribute('aria-selected') === 'true',
        })
      ) {
        return;
      }
      // Stop the focused Pressable / native button from also pressing.
      event.preventDefault();
      event.stopPropagation();
      submit();
    }
    // Capture: react-native-web Pressables stop Enter from bubbling up to window.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [active, onSubmitRef]);
}

const ENABLED = ':not([disabled]):not([aria-disabled="true"])';

/**
 * Where focus lands in a dialog: its text field, else the selected option, else the
 * first option, else a button. A dialog with a safe primary action focuses its last
 * button (the confirm: Enter presses it); others focus the first button past the header
 * ✕ (Cancel), so Enter can never fire a red action by default. Never the backdrop or card.
 */
export function initialFocusTarget(card: HTMLElement, submittable: boolean): HTMLElement | null {
  const buttons = Array.from(
    card.querySelectorAll<HTMLElement>(`button${ENABLED}, [role="button"]${ENABLED}`),
  );
  const body = buttons.filter((button) => button.getAttribute('aria-label') !== 'Close');
  return (
    card.querySelector<HTMLElement>(`input${ENABLED}, textarea${ENABLED}`) ??
    card.querySelector<HTMLElement>(`[aria-selected="true"]${ENABLED}`) ??
    card.querySelector<HTMLElement>(`[aria-selected]${ENABLED}`) ??
    (submittable ? body.at(-1) : body[0]) ??
    buttons[0] ??
    null
  );
}

/**
 * Web: Esc closes on the first press, even from a text field (capture, before the input).
 * Only while focus is in this card (or nowhere): a sub-dialog above it handles its own Esc.
 */
function useEscapeToClose(
  active: boolean,
  onRequestCloseRef: MutableRefObject<() => void>,
  cardId: string,
): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || !active || typeof window === 'undefined') return;
    function ours(event: KeyboardEvent): boolean {
      if (event.key !== 'Escape') return false;
      const target = event.target;
      if (!(target instanceof Node) || target === document.body) return true;
      return document.getElementById(cardId)?.contains(target) === true;
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (!ours(event)) return;
      event.preventDefault();
      event.stopPropagation();
      onRequestCloseRef.current();
    }
    // react-native-web's Modal also closes on Esc keyup; swallow it so one press closes once.
    function onKeyUp(event: KeyboardEvent): void {
      if (ours(event)) event.stopPropagation();
    }
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [active, onRequestCloseRef, cardId]);
}

/** Web: initial focus when a dialog opens or the host swaps content (not when a pick enables Enter). */
function useInitialFocus(
  visible: boolean,
  focusKey: string | undefined,
  submittableRef: MutableRefObject<boolean>,
  cardId: string,
): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof document === 'undefined') return;
    let frame = 0;
    let tries = 0;
    let placed: Element | null = null;
    // Runs after react-native-web's focus trap has made its own pick. Picker lists load
    // async, so keep looking for a field / option for a few frames unless the user moved on.
    const attempt = (): void => {
      const card = document.getElementById(cardId);
      // A list still loading (Next Bowler): wait for its options rather than parking on Cancel.
      if (card?.querySelector('[aria-busy="true"]')) {
        frame = requestAnimationFrame(attempt);
        return;
      }
      const target = card ? initialFocusTarget(card, submittableRef.current) : null;
      const active = document.activeElement;
      const untouched = placed == null || active === placed || !card?.contains(active);
      if (target && untouched && target !== active) {
        target.focus();
        placed = target;
      }
      const preferred = target?.matches('input, textarea, [aria-selected]') === true;
      if (!preferred && ++tries < 30) frame = requestAnimationFrame(attempt);
    };
    frame = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(frame);
  }, [visible, focusKey, submittableRef, cardId]);
}

/**
 * Web: the backdrop is never a keyboard target. A focus trap or another modal's focus
 * restore can land on it after the initial focus ran; Enter there would dismiss.
 */
function useBackdropFocusGuard(
  visible: boolean,
  submittableRef: MutableRefObject<boolean>,
  cardId: string,
  backdropId: string,
): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof document === 'undefined') return;
    const onBackdrop = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement && (target.id === backdropId || target.id === cardId);
    function focusCard(): void {
      const card = document.getElementById(cardId);
      if (card) (initialFocusTarget(card, submittableRef.current) ?? card).focus();
    }
    function onFocusIn(event: FocusEvent): void {
      if (onBackdrop(event.target)) focusCard();
    }
    function onKeyDown(event: KeyboardEvent): void {
      if ((event.key !== 'Enter' && event.key !== ' ') || !onBackdrop(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      focusCard();
    }
    document.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [visible, submittableRef, cardId, backdropId]);
}

/** Taps on the card must not reach the backdrop. */
function swallowPress(event: GestureResponderEvent | undefined): void {
  event?.stopPropagation();
}

export interface ModalShellProps {
  visible: boolean;
  /** ✕-equivalent: Esc, Android back, backdrop tap. */
  onRequestClose: () => void;
  /**
   * Enter (web) — the dialog's primary action. Leave unset for destructive dialogs:
   * Enter then only works on the focused button.
   */
  onSubmit?: () => void;
  /** Default true. */
  dismissOnBackdrop?: boolean;
  cardStyle?: StyleProp<ViewStyle>;
  /** Changes when the host swaps to another dialog (re-applies initial focus). */
  focusKey?: string;
  children: ReactNode;
}

/**
 * Cockpit dialog chrome: centred card (max-width 560, radius 15) on the navy backdrop.
 * Esc / backdrop close; react-native-web's Modal traps focus. Initial focus per
 * {@link initialFocusTarget}; with `onSubmit`, Enter confirms unless a control has focus.
 */
export function ModalShell({
  visible,
  onRequestClose,
  onSubmit,
  dismissOnBackdrop = true,
  cardStyle,
  focusKey,
  children,
}: ModalShellProps): ReactElement {
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  useEnterToSubmit(visible, onSubmitRef);
  const cardId = useId();
  const submittable = onSubmit != null;
  const submittableRef = useRef(submittable);
  submittableRef.current = submittable;
  useInitialFocus(visible, focusKey, submittableRef, cardId);
  const backdropId = `${cardId}-backdrop`;
  useBackdropFocusGuard(visible, submittableRef, cardId, backdropId);
  const onRequestCloseRef = useRef(onRequestClose);
  onRequestCloseRef.current = onRequestClose;
  useEscapeToClose(visible, onRequestCloseRef, cardId);

  // Fade in only: a closing dialog disappears at once, so its content never lingers.
  return (
    <Modal
      visible={visible}
      transparent
      animationType={visible ? 'fade' : 'none'}
      onRequestClose={onRequestClose}
    >
      <Pressable
        nativeID={backdropId}
        style={modalStyles.backdrop}
        onPress={dismissOnBackdrop ? onRequestClose : undefined}
        tabIndex={-1}
        accessibilityLabel={dismissOnBackdrop ? 'Dismiss' : undefined}
      >
        <Pressable
          style={[modalStyles.card, cardStyle]}
          onPress={swallowPress}
          nativeID={cardId}
          tabIndex={-1}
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
  /** Changes when the dialog moves to another step (re-applies initial focus). */
  focusKey?: string;
}

interface ModalHostApi {
  set: (id: string, entry: HostedEntry) => void;
  remove: (id: string) => void;
}

const ModalHostContext = createContext<ModalHostApi | null>(null);

/**
 * One cockpit modal for all dialogs. The newest open dialog owns the card, so
 * closing one and opening another in the same update (More → Short Run) swaps
 * the content inside the same modal instead of stacking a second one. A nested
 * host joins the outer one, so the whole app shares a single stack.
 */
export function ScoringModalHost({ children }: { children: ReactNode }): ReactElement {
  const outer = useContext(ModalHostContext);
  return outer ? <>{children}</> : <ModalHostRoot>{children}</ModalHostRoot>;
}

function ModalHostRoot({ children }: { children: ReactNode }): ReactElement {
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
  const activeId = entries.at(-1)?.[0];
  const active = entries.at(-1)?.[1] ?? null;
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  // Never stacked: a newly opened dialog closes whichever ones were still open under it.
  useEffect(() => {
    for (const [, entry] of entriesRef.current.slice(0, -1)) entry.onRequestClose();
  }, [activeId]);

  return (
    <ModalHostContext.Provider value={api}>
      {children}
      <ModalShell
        visible={active != null}
        onRequestClose={() => active?.onRequestClose()}
        onSubmit={active?.onSubmit}
        dismissOnBackdrop={active?.dismissOnBackdrop}
        cardStyle={active?.cardStyle}
        focusKey={`${activeId}:${active?.focusKey ?? ''}`}
      >
        {active?.content}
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
      focusKey={entry.focusKey}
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

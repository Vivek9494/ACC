import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { ConfirmModal } from '@acc/scoring-ui';

import { isCockpitEnvironment } from '../../lib/cockpit-environment';
import { useDesktopLayout } from '../../lib/desktop-layout';
import { ConfirmSheet, type ConfirmSheetRequest } from './ConfirmSheet';

type ConfirmSheetContextValue = {
  openConfirm: (request: ConfirmSheetRequest) => void;
};

const ConfirmSheetContext = createContext<ConfirmSheetContextValue | null>(null);

/** Imperative bridge for helpers that cannot use hooks (e.g. confirmDestructiveDeleteAlert). */
let confirmBridge: ((request: ConfirmSheetRequest) => void) | null = null;

export function openConfirmSheet(request: ConfirmSheetRequest): void {
  if (!confirmBridge) {
    throw new Error('ConfirmSheetProvider is not mounted.');
  }
  confirmBridge(request);
}

export function useConfirmSheet(): ConfirmSheetContextValue {
  const ctx = useContext(ConfirmSheetContext);
  if (!ctx) {
    throw new Error('useConfirmSheet must be used within ConfirmSheetProvider.');
  }
  return ctx;
}

/** Hosts one ConfirmSheet (cockpit: ConfirmModal) for the app — place under BottomSheetModalProvider. */
export function ConfirmSheetProvider({ children }: { children: ReactNode }): ReactElement {
  const [request, setRequest] = useState<ConfirmSheetRequest | null>(null);
  const { isDesktop } = useDesktopLayout();
  const Confirm = isCockpitEnvironment(isDesktop) ? ConfirmModal : ConfirmSheet;

  const openConfirm = useCallback((next: ConfirmSheetRequest) => {
    setRequest(next);
  }, []);

  useEffect(() => {
    confirmBridge = openConfirm;
    return () => {
      if (confirmBridge === openConfirm) {
        confirmBridge = null;
      }
    };
  }, [openConfirm]);

  const value = useMemo(() => ({ openConfirm }), [openConfirm]);

  return (
    <ConfirmSheetContext.Provider value={value}>
      {children}
      <Confirm request={request} onDismiss={() => setRequest(null)} />
    </ConfirmSheetContext.Provider>
  );
}

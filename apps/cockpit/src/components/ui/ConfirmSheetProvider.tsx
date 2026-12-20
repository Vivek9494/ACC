import { useEffect, useState, type ReactElement, type ReactNode } from 'react';

import { ConfirmModal, ScoringModalHost, type ConfirmSheetRequest } from '@acc/scoring-ui';

/** Imperative bridge for helpers that cannot use hooks (e.g. confirmDestructiveDeleteAlert). */
let confirmBridge: ((request: ConfirmSheetRequest) => void) | null = null;

export function openConfirmSheet(request: ConfirmSheetRequest): void {
  if (!confirmBridge) {
    throw new Error('ConfirmSheetProvider is not mounted.');
  }
  confirmBridge(request);
}

/**
 * Hosts the app's one ConfirmModal. Also the app-wide modal host, so a Confirm
 * replaces any open dialog instead of stacking.
 */
export function ConfirmSheetProvider({ children }: { children: ReactNode }): ReactElement {
  const [request, setRequest] = useState<ConfirmSheetRequest | null>(null);

  useEffect(() => {
    confirmBridge = setRequest;
    return () => {
      if (confirmBridge === setRequest) {
        confirmBridge = null;
      }
    };
  }, []);

  return (
    <ScoringModalHost>
      {children}
      <ConfirmModal request={request} onDismiss={() => setRequest(null)} />
    </ScoringModalHost>
  );
}

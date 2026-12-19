import type { AppBottomSheetHandle } from '@acc/ui';
import { useMemo, useRef } from 'react';

import type { DialogSurface } from './chrome';

/** Gorhom sheet surface for a dialog controller; the close is reported by the sheet's `onDismiss`. */
export function useSheetSurface() {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const surface = useMemo<DialogSurface>(
    () => ({
      show: () => sheetRef.current?.present(),
      hide: () => sheetRef.current?.dismiss(),
    }),
    [],
  );
  return { sheetRef, surface };
}

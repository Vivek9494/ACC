import type { GuestProvincePreference, ProvinceSummary } from '@acc/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { getProvinces } from '@acc/api-client';
import { detectGuestProvinceFromLocation } from './detect-guest-province';
import {
  loadGuestProvincePreference,
  saveGuestProvincePreference,
} from './guest-province-storage';
import { useAuth } from './auth-context';

export type GuestProvinceStatus =
  | 'loading-preference'
  | 'ready'
  | 'detecting'
  | 'needs-explainer'
  | 'needs-picker';

export interface GuestProvinceContextValue {
  /** Null provinceId = All provinces. Undefined while preference is still loading. */
  preference: GuestProvincePreference | null | undefined;
  status: GuestProvinceStatus;
  provinces: ProvinceSummary[];
  pickerMessage: string | null;
  /** Begin first-visit flow (explainer) or no-op if already saved. */
  ensureGuestProvince: () => void;
  openPicker: (message?: string | null) => void;
  closePicker: () => void;
  closeExplainer: () => void;
  selectProvince: (province: ProvinceSummary | null) => Promise<void>;
  useCurrentLocation: () => Promise<void>;
  acceptExplainerUseLocation: () => Promise<void>;
  acceptExplainerChooseProvince: () => void;
  showExplainer: boolean;
  showPicker: boolean;
}

const GuestProvinceContext = createContext<GuestProvinceContextValue | null>(null);

const ALL_PROVINCES_PREFERENCE: GuestProvincePreference = {
  provinceId: null,
  provinceName: null,
  source: 'manual',
};

export function GuestProvinceProvider({ children }: { children: ReactNode }): React.ReactElement {
  const { status: authStatus } = useAuth();
  const isGuest = authStatus === 'unauthenticated';

  const [preference, setPreference] = useState<GuestProvincePreference | null | undefined>(
    undefined,
  );
  const [provinces, setProvinces] = useState<ProvinceSummary[]>([]);
  const [status, setStatus] = useState<GuestProvinceStatus>('loading-preference');
  const [showExplainer, setShowExplainer] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerMessage, setPickerMessage] = useState<string | null>(null);
  const ensureStartedRef = useRef(false);
  const provincesRef = useRef<ProvinceSummary[]>([]);

  useEffect(() => {
    if (!isGuest) {
      setPreference(undefined);
      setStatus('ready');
      setShowExplainer(false);
      setShowPicker(false);
      ensureStartedRef.current = false;
      return;
    }

    let cancelled = false;
    (async () => {
      setStatus('loading-preference');
      const [saved, provinceRows] = await Promise.all([
        loadGuestProvincePreference(),
        getProvinces().catch(() => [] as ProvinceSummary[]),
      ]);
      if (cancelled) {
        return;
      }
      provincesRef.current = provinceRows;
      setProvinces(provinceRows);
      if (saved) {
        setPreference(saved);
        setStatus('ready');
      } else {
        setPreference(undefined);
        setStatus('needs-explainer');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isGuest]);

  const persist = useCallback(async (next: GuestProvincePreference) => {
    await saveGuestProvincePreference(next);
    setPreference(next);
    setStatus('ready');
  }, []);

  const openPicker = useCallback((message: string | null = null) => {
    setPickerMessage(message);
    setShowExplainer(false);
    setShowPicker(true);
    setStatus('needs-picker');
  }, []);

  const closePicker = useCallback(() => {
    setShowPicker(false);
    setPickerMessage(null);
    // Dismiss without selection → All provinces when nothing saved yet.
    setPreference((current) => {
      if (current === undefined) {
        void saveGuestProvincePreference(ALL_PROVINCES_PREFERENCE);
        return ALL_PROVINCES_PREFERENCE;
      }
      return current;
    });
    setStatus('ready');
  }, []);

  const closeExplainer = useCallback(() => {
    setShowExplainer(false);
    setPreference((current) => {
      if (current === undefined) {
        void saveGuestProvincePreference(ALL_PROVINCES_PREFERENCE);
        return ALL_PROVINCES_PREFERENCE;
      }
      return current;
    });
    setStatus('ready');
  }, []);

  const ensureGuestProvince = useCallback(() => {
    if (!isGuest || ensureStartedRef.current) {
      return;
    }
    if (preference !== undefined && preference !== null) {
      ensureStartedRef.current = true;
      return;
    }
    if (status === 'loading-preference') {
      return;
    }
    ensureStartedRef.current = true;
    if (status === 'needs-explainer' || preference === undefined) {
      setShowExplainer(true);
    }
  }, [isGuest, preference, status]);

  const runDetect = useCallback(async () => {
    setShowExplainer(false);
    setShowPicker(false);
    setStatus('detecting');
    const rows =
      provincesRef.current.length > 0
        ? provincesRef.current
        : await getProvinces().catch(() => [] as ProvinceSummary[]);
    provincesRef.current = rows;
    setProvinces(rows);

    const result = await detectGuestProvinceFromLocation(rows);
    if (result.ok) {
      await persist(result.preference);
      return;
    }
    openPicker("We couldn't detect your province. Please choose one.");
  }, [openPicker, persist]);

  const acceptExplainerUseLocation = useCallback(async () => {
    await runDetect();
  }, [runDetect]);

  const acceptExplainerChooseProvince = useCallback(() => {
    openPicker(null);
  }, [openPicker]);

  const selectProvince = useCallback(
    async (province: ProvinceSummary | null) => {
      const next: GuestProvincePreference = province
        ? { provinceId: province.id, provinceName: province.name, source: 'manual' }
        : ALL_PROVINCES_PREFERENCE;
      await persist(next);
      setShowPicker(false);
      setPickerMessage(null);
    },
    [persist],
  );

  const useCurrentLocation = useCallback(async () => {
    setShowPicker(false);
    await runDetect();
  }, [runDetect]);

  const value = useMemo<GuestProvinceContextValue>(
    () => ({
      preference: isGuest ? preference : undefined,
      status: isGuest ? status : 'ready',
      provinces,
      pickerMessage,
      ensureGuestProvince,
      openPicker,
      closePicker,
      closeExplainer,
      selectProvince,
      useCurrentLocation,
      acceptExplainerUseLocation,
      acceptExplainerChooseProvince,
      showExplainer: isGuest && showExplainer,
      showPicker: isGuest && showPicker,
    }),
    [
      acceptExplainerChooseProvince,
      acceptExplainerUseLocation,
      closeExplainer,
      closePicker,
      ensureGuestProvince,
      isGuest,
      openPicker,
      pickerMessage,
      preference,
      provinces,
      selectProvince,
      showExplainer,
      showPicker,
      status,
      useCurrentLocation,
    ],
  );

  return (
    <GuestProvinceContext.Provider value={value}>{children}</GuestProvinceContext.Provider>
  );
}

export function useGuestProvince(): GuestProvinceContextValue {
  const value = useContext(GuestProvinceContext);
  if (!value) {
    throw new Error('useGuestProvince must be used within GuestProvinceProvider');
  }
  return value;
}

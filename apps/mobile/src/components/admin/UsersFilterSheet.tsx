import { DialogHeader } from '@acc/scoring-ui';
import { ADMIN_PLATFORM_ROLES, ADMIN_USER_ROLE_LABELS, type UserRole } from '@acc/types';
import {
  AppBottomSheet,
  Button,
  labelClassName,
  Text,
  type AppBottomSheetHandle,
} from '@acc/ui';
import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type ReactElement } from 'react';
import { View } from 'react-native';

import { PillTabBar } from '../ui/PillTabBar';
import { Select, type SelectOption } from '../ui/Select';

const ALL_FILTER_VALUE = '';
const ALL_ROLES = 'ALL_ROLES';

type RoleChipValue = UserRole | typeof ALL_ROLES;

const ROLE_OPTIONS: readonly { value: RoleChipValue; label: string }[] = [
  { value: ALL_ROLES, label: 'All Roles' },
  ...ADMIN_PLATFORM_ROLES.map((role) => ({ value: role, label: ADMIN_USER_ROLE_LABELS[role] })),
];

export interface UsersFilterProvince {
  id: string;
  name: string;
}

export interface UsersFilterCenter {
  id: string;
  name: string;
  provinceId: string;
}

export interface UserListFilters {
  provinceId: string | null;
  centerId: string | null;
  /** Platform `User.role`; null = all roles. */
  role: UserRole | null;
}

export const DEFAULT_USER_LIST_FILTERS: UserListFilters = {
  provinceId: null,
  centerId: null,
  role: null,
};

export interface UsersFilterSheetHandle {
  present: () => void;
}

export interface UsersFilterSheetProps {
  applied: UserListFilters;
  provinces: readonly UsersFilterProvince[];
  centers: readonly UsersFilterCenter[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onApply: (filters: UserListFilters) => void;
}

/** Draft until Apply; ✕ / swipe / backdrop discard the draft. */
export const UsersFilterSheet = forwardRef<UsersFilterSheetHandle, UsersFilterSheetProps>(
  function UsersFilterSheet(
    { applied, provinces, centers, loading, error, onRetry, onApply },
    ref,
  ): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
    const [draft, setDraft] = useState(applied);

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          setDraft(applied);
          sheetRef.current?.present();
        },
      }),
      [applied],
    );

    const provinceOptions: SelectOption[] = useMemo(
      () => [
        { value: ALL_FILTER_VALUE, label: 'All Provinces' },
        ...provinces.map((province) => ({ value: province.id, label: province.name })),
      ],
      [provinces],
    );

    const centerOptions: SelectOption[] = useMemo(() => {
      const pool = draft.provinceId
        ? centers.filter((center) => center.provinceId === draft.provinceId)
        : centers;
      return [
        { value: ALL_FILTER_VALUE, label: 'All Centers' },
        ...pool.map((center) => ({ value: center.id, label: center.name })),
      ];
    }, [centers, draft.provinceId]);

    function changeProvince(value: string): void {
      const provinceId = value === ALL_FILTER_VALUE ? null : value;
      setDraft((current) => {
        const center = centers.find((row) => row.id === current.centerId);
        const keepCenter = provinceId == null || center?.provinceId === provinceId;
        return { ...current, provinceId, centerId: keepCenter ? current.centerId : null };
      });
    }

    function changeCenter(value: string): void {
      const centerId = value === ALL_FILTER_VALUE ? null : value;
      setDraft((current) => ({
        ...current,
        centerId,
        provinceId:
          centerId == null
            ? current.provinceId
            : (centers.find((row) => row.id === centerId)?.provinceId ?? current.provinceId),
      }));
    }

    function apply(): void {
      onApply(draft);
      sheetRef.current?.dismiss();
    }

    return (
      <AppBottomSheet ref={sheetRef}>
        <DialogHeader title="Filter Users" onClose={() => sheetRef.current?.dismiss()} />
        <View className="gap-5 px-5 pb-2 pt-4">
          <Select
            label="Province"
            value={draft.provinceId ?? ALL_FILTER_VALUE}
            options={provinceOptions}
            onChange={changeProvince}
            loading={loading}
            disabled={loading}
            error={error}
            onRetry={onRetry}
            emptyMessage="No provinces found"
            containerClassName="mb-0"
          />
          <Select
            label="Center"
            value={draft.centerId ?? ALL_FILTER_VALUE}
            options={centerOptions}
            onChange={changeCenter}
            loading={loading}
            disabled={loading}
            emptyMessage={draft.provinceId ? 'No centers in this province' : 'No centers found'}
            containerClassName="mb-0"
          />
          <View>
            <Text className={labelClassName()}>Role</Text>
            <PillTabBar
              options={ROLE_OPTIONS}
              value={draft.role ?? ALL_ROLES}
              onChange={(value: RoleChipValue) =>
                setDraft((current) => ({ ...current, role: value === ALL_ROLES ? null : value }))
              }
              layout="scroll"
              accessibilityLabel="Role"
            />
          </View>
          <View className="flex-row gap-3 pt-1">
            <Button
              variant="tertiary"
              label="Reset"
              onPress={() => setDraft(DEFAULT_USER_LIST_FILTERS)}
              className="flex-1"
            />
            <Button label="Apply" onPress={apply} className="flex-1" />
          </View>
        </View>
      </AppBottomSheet>
    );
  },
);

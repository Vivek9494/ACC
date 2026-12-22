import {
  ADMIN_USER_ROLE_LABELS,
  ADMIN_USERS_PAGE_SIZE,
  type AdminUserSummary,
  type AdminUsersPage,
  type ListAdminUsersParams,
} from '@acc/types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminUserListCard } from './AdminUserListCard';
import { AssignRoleSheet } from './AssignRoleSheet';
import { CircularAddButton } from '../ui/CircularAddButton';
import { KeyboardAwareFormContainer } from '../ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../ui/ScreenHeader';
import {
  DEFAULT_USER_LIST_FILTERS,
  UsersFilterSheet,
  type UserListFilters,
  type UsersFilterCenter,
  type UsersFilterProvince,
  type UsersFilterSheetHandle,
} from './UsersFilterSheet';
import { Button, Text, TextInput, FIELD_MUTED, FIELD_ORANGE } from '@acc/ui';
import {
  ApiRequestError,
  deleteAdminUser,
  getCenters,
  getProvinces,
  listAdminUsers,
  listCentersAdmin,
  listProvincesAdmin,
  unlockAdminAccount,
  updateAdminUserStatus,
} from '@acc/api-client';
import { useAuth } from '../../lib/auth-context';
import { confirmActionAlert } from '../../lib/confirm-action-alert';
import { confirmDestructiveDeleteAlert } from '../../lib/confirm-destructive-delete';

const SEARCH_DEBOUNCE_MS = 350;

export interface AdminUsersDirectoryScreenProps {
  /** When true, show create/edit/delete affordances and load admin geography APIs. */
  manageUsers: boolean;
  userDetailHref: (userId: string) => Href;
  newUserHref?: Href;
  editUserHref?: (userId: string) => Href;
}

/** System-wide user directory — full management for Admin, view-only for Club Manager. */
export function AdminUsersDirectoryScreen({
  manageUsers,
  userDetailHref,
  newUserHref,
  editUserHref,
}: AdminUsersDirectoryScreenProps): React.ReactElement {
  const router = useRouter();
  const { user: authUser } = useAuth();
  const [items, setItems] = useState<AdminUserSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [assignRoleUser, setAssignRoleUser] = useState<AdminUserSummary | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState<UserListFilters>(DEFAULT_USER_LIST_FILTERS);
  const [provinces, setProvinces] = useState<UsersFilterProvince[]>([]);
  const [centers, setCenters] = useState<UsersFilterCenter[]>([]);
  const filterSheetRef = useRef<UsersFilterSheetHandle>(null);
  const [geoLoading, setGeoLoading] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const hasActiveFilters =
    filters.provinceId != null || filters.centerId != null || filters.role != null;
  const filterSummary = [
    provinces.find((province) => province.id === filters.provinceId)?.name,
    centers.find((center) => center.id === filters.centerId)?.name,
    filters.role ? ADMIN_USER_ROLE_LABELS[filters.role] : undefined,
  ]
    .filter((name): name is string => Boolean(name))
    .join(' · ');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const loadGeography = useCallback(() => {
    setGeoLoading(true);
    setGeoError(null);
    const loader = manageUsers
      ? Promise.all([listProvincesAdmin(), listCentersAdmin()]).then(
          ([provinceRows, centerRows]) => {
            setProvinces(provinceRows.map((row) => ({ id: row.id, name: row.name })));
            setCenters(
              centerRows.map((row) => ({
                id: row.id,
                name: row.name,
                provinceId: row.provinceId,
              })),
            );
          },
        )
      : Promise.all([getProvinces(), getCenters()]).then(([provinceRows, centerRows]) => {
          setProvinces(provinceRows);
          setCenters(centerRows);
        });

    return loader
      .catch((err: unknown) => {
        setGeoError(
          err instanceof ApiRequestError
            ? err.message
            : 'Could not load province and center filters.',
        );
      })
      .finally(() => setGeoLoading(false));
  }, [manageUsers]);

  useEffect(() => {
    void loadGeography();
  }, [loadGeography]);

  const loadPage = useCallback(
    async (
      mode: 'reset' | 'more',
      query: string,
      activeFilters: UserListFilters,
      cursor: string | null,
    ) => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;

      if (mode === 'reset') {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const params: ListAdminUsersParams = {
          q: query.trim() || undefined,
          provinceId: activeFilters.provinceId ?? undefined,
          centerId: activeFilters.centerId ?? undefined,
          role: activeFilters.role ?? undefined,
          limit: ADMIN_USERS_PAGE_SIZE,
          ...(mode === 'more' && cursor ? { cursor } : {}),
        };
        const page: AdminUsersPage = await listAdminUsers(params);
        if (requestIdRef.current !== requestId) {
          return;
        }
        setItems((current) => (mode === 'reset' ? page.items : [...current, ...page.items]));
        setNextCursor(page.nextCursor);
        setError(null);
      } catch (err) {
        if (requestIdRef.current !== requestId) {
          return;
        }
        if (mode === 'reset') {
          setItems([]);
          setNextCursor(null);
        }
        setError(
          err instanceof ApiRequestError
            ? err.message
            : 'You do not have permission to view users.',
        );
      } finally {
        if (requestIdRef.current === requestId) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void loadPage('reset', debouncedSearch, filters, null);
    }, [debouncedSearch, filters, loadPage]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadPage('reset', debouncedSearch, filters, null);
  }, [debouncedSearch, filters, loadPage]);

  const onEndReached = useCallback(() => {
    if (loading || loadingMore || !nextCursor) {
      return;
    }
    void loadPage('more', debouncedSearch, filters, nextCursor);
  }, [debouncedSearch, filters, loadPage, loading, loadingMore, nextCursor]);

  function clearFilters(): void {
    setFilters(DEFAULT_USER_LIST_FILTERS);
  }

  async function applyStatusChange(user: AdminUserSummary, nextActive: boolean): Promise<void> {
    setActionError(null);
    try {
      const updated = await updateAdminUserStatus(user.id, { isActive: nextActive });
      setItems((current) =>
        current.map((row) =>
          row.id === user.id ? { ...row, isActive: updated.isActive } : row,
        ),
      );
    } catch (err) {
      console.error('Failed to update user status', err);
      setActionError("Couldn't update status. Please try again.");
      throw err;
    }
  }

  function requestToggleStatus(user: AdminUserSummary): void {
    const displayName = `${user.firstName} ${user.lastName}`.trim();
    if (user.isActive) {
      confirmActionAlert({
        title: `Deactivate ${displayName}?`,
        message:
          "They won't be able to log in and won't appear in invites, rosters, or team selection. You can reactivate them later.",
        confirmLabel: 'Deactivate',
        onConfirm: () => applyStatusChange(user, false),
      });
      return;
    }
    confirmActionAlert({
      title: `Reactivate ${displayName}?`,
      message: "They'll be able to log in and appear in selection lists again.",
      confirmLabel: 'Reactivate',
      onConfirm: () => applyStatusChange(user, true),
    });
  }

  function requestUnlockUser(user: AdminUserSummary): void {
    const displayName = `${user.firstName} ${user.lastName}`.trim();
    confirmActionAlert({
      title: `Unlock ${displayName}?`,
      message: 'This clears their password-reset lock so they can request a new OTP.',
      confirmLabel: 'Unlock',
      onConfirm: async () => {
        await unlockAdminAccount({ userId: user.id });
        setItems((current) =>
          current.map((row) => (row.id === user.id ? { ...row, isLocked: false } : row)),
        );
      },
    });
  }

  function requestDeleteUser(user: AdminUserSummary): void {
    const displayName = `${user.firstName} ${user.lastName}`.trim();
    confirmDestructiveDeleteAlert({
      title: `Delete ${displayName}?`,
      message: "This can't be undone.",
      onConfirm: async () => {
        await deleteAdminUser(user.id);
        setItems((current) => current.filter((row) => row.id !== user.id));
      },
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader showBack={false} title="Users" titlePlacement="inline" />
      <KeyboardAwareFormContainer>
        <View className="z-10 bg-background px-4 pb-4">
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <TextInput
                placeholder="Search by name or mobile number…"
                value={search}
                onChangeText={setSearch}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                containerClassName="mb-0"
                rightAccessory={
                  <Pressable
                    onPress={() => filterSheetRef.current?.present()}
                    accessibilityRole="button"
                    accessibilityLabel={
                      hasActiveFilters ? 'Filter users, filters active' : 'Filter users'
                    }
                    hitSlop={8}
                    className="h-9 w-9 items-center justify-center active:opacity-70"
                  >
                    <MaterialIcons
                      name="filter-list"
                      size={22}
                      color={hasActiveFilters ? FIELD_ORANGE : FIELD_MUTED}
                    />
                    {hasActiveFilters ? (
                      <View
                        className="absolute right-1 top-1 h-2 w-2 rounded-full"
                        style={{ backgroundColor: FIELD_ORANGE }}
                      />
                    ) : null}
                  </Pressable>
                }
              />
            </View>
            {manageUsers && newUserHref ? (
              <CircularAddButton
                shape="square"
                accessibilityLabel="Add user"
                onPress={() => router.push(newUserHref)}
              />
            ) : null}
          </View>
          {hasActiveFilters && filterSummary ? (
            <View className="mt-2 flex-row items-center gap-1">
              <Text
                className="min-w-0 shrink font-sans-semibold text-sm text-primary"
                numberOfLines={1}
              >
                {filterSummary}
              </Text>
              <Pressable
                onPress={clearFilters}
                accessibilityRole="button"
                accessibilityLabel="Clear filters"
                hitSlop={12}
                className="h-6 w-6 items-center justify-center active:opacity-70"
              >
                <MaterialIcons name="close" size={16} color={FIELD_MUTED} />
              </Pressable>
            </View>
          ) : null}
          {actionError ? (
            <Text className="mt-2 font-sans text-sm text-primary">{actionError}</Text>
          ) : null}
        </View>

        {loading && items.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={FIELD_ORANGE} />
          </View>
        ) : null}

        {!loading && error && items.length === 0 ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-center font-sans text-base text-primary">{error}</Text>
          </View>
        ) : null}

        {!error || items.length > 0 ? (
          <FlatList
            className="flex-1"
            contentContainerClassName="gap-3 px-4 pb-10"
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <AdminUserListCard
                user={item}
                showRowActions={manageUsers}
                onPress={() => router.push(userDetailHref(item.id))}
                onEdit={
                  manageUsers && editUserHref
                    ? () => router.push(editUserHref(item.id))
                    : undefined
                }
                onAssignRole={
                  manageUsers && authUser?.id !== item.id
                    ? () => setAssignRoleUser(item)
                    : undefined
                }
                onToggleStatus={() => requestToggleStatus(item)}
                onDelete={() => requestDeleteUser(item)}
                onUnlock={manageUsers ? () => requestUnlockUser(item) : undefined}
              />
            )}
            ListEmptyComponent={
              loading ? null : hasActiveFilters ? (
                <View className="items-center gap-4 py-16">
                  <Text className="text-center font-sans text-base text-text-muted">
                    No users match these filters
                  </Text>
                  <Button label="Reset filters" variant="tertiary" onPress={clearFilters} />
                </View>
              ) : (
                <Text className="py-16 text-center font-sans text-base text-text-muted">
                  No users match your search.
                </Text>
              )
            }
            ListFooterComponent={
              loadingMore ? (
                <View className="py-4">
                  <ActivityIndicator color={FIELD_ORANGE} />
                </View>
              ) : null
            }
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={FIELD_ORANGE} />
            }
            onEndReached={onEndReached}
            onEndReachedThreshold={0.4}
          />
        ) : null}
      </KeyboardAwareFormContainer>

      <UsersFilterSheet
        ref={filterSheetRef}
        applied={filters}
        provinces={provinces}
        centers={centers}
        loading={geoLoading}
        error={geoError}
        onRetry={() => void loadGeography()}
        onApply={setFilters}
      />

      <AssignRoleSheet
        user={assignRoleUser}
        onDismiss={() => setAssignRoleUser(null)}
        onAssigned={(updated) => {
          setAssignRoleUser(null);
          setItems((rows) =>
            rows.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
          );
          Alert.alert(
            'Role assigned',
            `${updated.firstName} ${updated.lastName} is now ${ADMIN_USER_ROLE_LABELS[updated.platformRole]}.`,
          );
        }}
      />
    </SafeAreaView>
  );
}

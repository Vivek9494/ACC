import {
  ADMIN_ASSIGNABLE_ROLES,
  ADMIN_USER_ROLE_LABELS,
  type AdminUserSummary,
  type UserRole,
} from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiRequestError, updateAdminUserRole } from '@acc/api-client';
import { openAfterMenuClose } from '../../lib/open-after-menu-close';
import { colors } from '../../theme/colors';
import { radius } from '../../theme/radius';
import { TYPE } from '../../theme/typography';
import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const DIVIDER = '#DCEBEE';
const MUTED = '#4F7393';

export interface AssignRoleSheetProps {
  user: AdminUserSummary | null;
  onDismiss: () => void;
  onAssigned: (user: AdminUserSummary) => void;
}

function RoleRadio({ selected }: { selected: boolean }): ReactElement {
  if (selected) {
    return (
      <View className="rounded-full bg-primary-container p-1">
        <Ionicons name="checkmark-circle" size={20} color={FIELD_ORANGE} />
      </View>
    );
  }
  return <View className="h-6 w-6 rounded-full border-2 border-outline-variant" />;
}

/** Admin ⋮ → Assign a Role — platform role picker sheet. */
export function AssignRoleSheet({
  user,
  onDismiss,
  onAssigned,
}: AssignRoleSheetProps): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipDismissCallbackRef = useRef(false);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      // Do NOT dismiss() here — see NameFormSheet. Leaves modal stuck in DISMISSING.
      return;
    }
    skipDismissCallbackRef.current = false;
    setSelectedRole(user.platformRole);
    setError(null);
    setSaving(false);
    const { cancel } = openAfterMenuClose(() => {
      sheetRef.current?.present();
    });
    return cancel;
  }, [user]);

  const currentRole = user?.platformRole ?? null;
  const displayName = user ? `${user.firstName} ${user.lastName}`.trim() : '';
  const canAssign =
    selectedRole != null && currentRole != null && selectedRole !== currentRole && !saving;

  const closeWithoutSaving = useCallback(() => {
    skipDismissCallbackRef.current = true;
    sheetRef.current?.dismiss();
    onDismiss();
  }, [onDismiss]);

  async function onAssign(): Promise<void> {
    if (!user || !selectedRole || !canAssign) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateAdminUserRole(user.id, { platformRole: selectedRole });
      skipDismissCallbackRef.current = true;
      sheetRef.current?.dismiss();
      onAssigned({
        ...user,
        platformRole: updated.platformRole,
        roles: [updated.platformRole],
      });
      onDismiss();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not assign role.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppBottomSheet
      ref={sheetRef}
      onDismiss={() => {
        if (!skipDismissCallbackRef.current) {
          onDismiss();
        }
        skipDismissCallbackRef.current = false;
      }}
    >
      <View style={styles.header}>
        <View style={styles.headerTitles}>
          <Text style={styles.title} numberOfLines={1}>
            Assign a Role
          </Text>
          {displayName ? (
            <Text style={styles.subtitle} numberOfLines={2}>
              {displayName}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={closeWithoutSaving}
          hitSlop={CLOSE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.closeButton}
        >
          <Ionicons name="close" size={18} color={NAVY} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {ADMIN_ASSIGNABLE_ROLES.map((role) => {
          const selected = selectedRole === role;
          const isCurrent = currentRole === role;
          return (
            <Pressable
              key={role}
              onPress={() => {
                setSelectedRole(role);
                setError(null);
              }}
              disabled={saving}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${ADMIN_USER_ROLE_LABELS[role]}${isCurrent ? ', current' : ''}`}
              style={[styles.row, selected ? styles.rowSelected : null]}
              className="active:opacity-90"
            >
              <RoleRadio selected={selected} />
              <View style={styles.rowText}>
                <Text style={styles.roleName}>{ADMIN_USER_ROLE_LABELS[role]}</Text>
                {isCurrent ? <Text style={styles.currentLabel}>Current</Text> : null}
              </View>
            </Pressable>
          );
        })}
        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Button
          variant="tertiary"
          label="Cancel"
          onPress={closeWithoutSaving}
          disabled={saving}
          className="flex-1"
        />
        <Button
          variant="primary"
          label="Assign Role"
          loading={saving}
          disabled={!canAssign}
          onPress={() => void onAssign()}
          className="flex-1"
        />
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DIVIDER,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: NAVY,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: MUTED,
  },
  closeButton: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
  },
  rowSelected: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#FFF7F0',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  roleName: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    color: NAVY,
  },
  currentLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: MUTED,
  },
  errorText: {
    marginTop: 4,
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: colors.error,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
